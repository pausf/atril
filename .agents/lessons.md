## 2026-11-09 · add-atril-core · 6→7
In-place mode wrote Claude's trust flag for the person's own checkout, breaking W31's "a folder Atril created": the W31 proof only exercised a worktree path. Fixed: trust only non-in-place workspaces; new test "never trusts the person's own checkout" (seen red when trusting always).
Check: src/main/workspaces.test.ts «never trusts the person's own checkout»

## 2026-11-09 · add-atril-core · 6→7
Clicking a needs-you notification only selected the workspace, which stayed hidden behind Tareas or Ajustes. Fixed: the click also switches to Trabajo; W38 with "notification click opens the workspace from any screen" (seen red without the switch).
Check: src/renderer/a11y.test.ts «notification click opens the workspace from any screen»

## 2026-11-09 · add-atril-core · 6→7
spec-work-inbox.md still scoped the REST API OUT and said the token never passes through Atril after the decision log moved Jira to REST with a saved token. Fixed the two lines; a decision that changes scope must sweep Scope boundaries and Never-scoped-out in the same edit.
Check: none — a scope decision must be swept through spec text; reviewer judgment

## 2026-11-09 · add-atril-core · 6→7
Dev-only snapshot hooks in main had no outcome behind them and let an env var swap the real inbox for fake data. Fixed: one constant, undefined when packaged; documented under Complexity deliberately kept.
Check: src/main/index.ts «app.isPackaged ? undefined : process.env['ATRIL_SNAPSHOT']»

## 2026-11-09 · add-atril-core · 6→7
I3's proof checked only main's { error: 'unconfigured' }, not the "Conecta Jira en Ajustes" link it promises, and its name still said "jira init". Fixed: I3 now cites the renderer test "inbox without a jira token links to ajustes" (seen red without the link); the main test renamed.
Check: src/renderer/inbox/inbox.test.ts «inbox without a jira token links to ajustes»

## 2026-11-09 · add-atril-core · 6→7
Question raised: trust.ts copied the whole ~/.claude.json into ~/.atril/backups on every launch, which can hold MCP secrets. Fixed by removing the copy; "trusts its own worktree without copying the claude config" asserts no backups dir (seen red before removal). No real backup existed on the person's machine.
Check: src/main/workspaces.test.ts «trusts its own worktree without copying the claude config»

## 2026-11-09 · add-atril-core · 6→7
Question raised: claude-hook.sh resolves its session with `tmux display -p '#S'` without -t. Checked, not a bug: with two sessions and the other one most recent, the hook still wrote its own (tmux reads $TMUX of the pane). Kept "hook writes the state of its own session when several exist" as a regression proof; no code change.
Check: src/main/status.test.ts «hook writes the state of its own session when several exist»

## 2026-11-09 · add-atril-core · 8
The landing commit went in with one red test: the gate ran inside a `&&` chain whose last command (`rg`) returned 0 whatever the test said. Cause of the red: every test file shared one temp ATRIL_CLAUDE_JSON, and a parallel Start test wrote a trust entry into it. Fixed: a vitest setup file gives each test file its own path; full suite green 3 runs in a row. Lesson: read the gate's own exit code before committing, never a filter's.
Check: test/setup.ts «ATRIL_CLAUDE_JSON»

## 2026-11-09 · use-jira-board-columns · 6→7
Reviewer found nothing against the contract; raised that S9's proof mocks IPC so it cannot show the board kept on Reemplazar / forgotten on Borrar. Fixed: split into S10 citing the main-side store test that already proved it.
Check: src/main/credentials/store.test.ts «board survives replacing the token and is forgotten on delete»

## 2026-11-09 · use-jira-board-columns · 6→7
Reviewer asked whether I17's "first column" is the board's first column even when empty. Answered (assumed): yes — an empty first column means nothing to start. No code change.
Check: none — an answered reviewer question, no code change

## 2026-11-09 · add-agent-activity · 6→7
A7's proof claimed "pushes two lines" but only seeded the mock before render, so a broken live update passed. Fixed: the mock now fans out activity events; the test pushes a line after render and asserts feed and row update (seen red with the subscription unhooked).
Check: src/renderer/activity.test.ts «the feed shows the latest activity and the row does not»

## 2026-11-09 · add-agent-activity · 6→7
A .gitignore hunk rode on this branch outside the contract — it came from the separate "make it private" request. Logged in the decision log; lesson: commit a side request on its own branch or say so in the change that carries it.
Check: none — a side request on a branch is process discipline, not mechanical

## 2026-11-09 · add-agent-activity · 6→7
Subagent descriptions were shown up to the 200-char line cap and can carry prompt-like text. Fixed: capped at 80 like the prompt; assertion seen red at 200.
Check: src/main/subagents.test.ts «the log reads like Claude Code»

## 2026-11-09 · add-agent-activity · 6
Two commits in a row went in with a red gate (a chain that did not stop). Fixed the habit: commits now run behind an explicit "all three exit codes are 0" guard. The red that guard then caught was a real race: tmux set remain-on-exit after starting the agent, so an agent that exits at once took its session away. Fixed by starting the pane idle, setting options, then respawn-pane with the agent (W39, red 2/3 before, green 5/5 after).
Check: src/main/tmux.test.ts «an agent that exits at once still leaves its session»

## 2026-11-09 · add-next-up · 6→7
Two queued proposals (add-own-tasks, add-create-repo) rode on this branch outside the contract. Docs only, left in place: same lesson as add-agent-activity — capture a side request on its own commit and say so.
Check: src/main/rules.test.ts «the ratchets hold»

## 2026-11-09 · add-next-up · 6→7
N3's "ignore a click within 1 s of a reply" is proven only against the event order we assume; nobody has watched a real macOS notification reply. Not fixed: needs a manual reply from a real notification.
Check: none — needs a manual reply from a real macOS notification; not fixed

## 2026-11-09 · add-next-up · 6→7
⌘↩ on a task the renderer had not loaded yet did nothing, silently (`setStarting(null)`). Fixed: it falls back to Tareas, which refetches on mount; N2 amended, case added to its proof and seen red first.
Check: src/renderer/nextup.test.ts «command enter opens the next item»

## 2026-11-09 · add-own-tasks · 4→5
spec-reviewer found six gaps the contract left to the builder: what a slug "word" is, the Nueva tarea button without Jira, the agent of an own task, three promises on one proof (I23), the argv shape of W40 and a proof that could not tell a newline from a second argument, and a refactor of StartDialog with no proof. All settled in the document before code.
Check: none — spec gaps settled in the document before code; reviewer judgment

## 2026-11-09 · add-own-tasks · 6→7
A non-string `task` over IPC was silently dropped and opened a plain agent instead of being refused (trust boundary). Fixed: main forwards anything but undefined and `taskPrompt` refuses non-strings with W41's message; seen red on `null` first.
Check: src/main/workspaces.test.ts «invalid task text creates nothing»

## 2026-11-09 · add-own-tasks · 6→7
W40's proof used the test argv override, so the production `agentArgv` path had no proof that the prompt stays last. Fixed: agent.test.ts asserts it after every flag (green at once: the code was right, the proof was missing).
Check: src/main/agent.test.ts «the flow prompt is the last argument, after every flag»

## 2026-11-09 · add-own-tasks · 1
Queued add-language rode on this branch, an hour after logging the same lesson. Docs only; add-flow-documents is now kept uncommitted until its own branch.
Check: src/main/rules.test.ts «the ratchets hold»

## 2026-11-09 · fix-test-home-leak · 6
A tmux test that timed out under load kept writing after afterEach deleted ATRIL_HOME, so its workspace record landed in the person's real ~/.atril (seen as a ghost «feat/q1 · demo» in the app). Fixed at the root: under vitest a missing path env throws (W42), and every module resolves the home through one function. The guard then caught four argv tests resolving against the real home.
Check: src/main/paths.test.ts «a test without its own home never reaches the real one»

## 2026-11-09 · move-repos-to-settings · 4→5
spec-reviewer caught I23 (empty text disables Empezar, unscoped) contradicting the new I27 (empty text allowed in «Nuevo trabajo»), plus Auto's meaning, the «Ir a Ajustes» behaviour, the dialog copy without text and S12 holding two promises. Lesson: when a delta loosens a rule, amend the old criterion's scope in the same delta instead of only adding the new one.
Check: none — a spec criterion scope amended by hand; reviewer judgment

## 2026-11-09 · add-flow-documents · 4→5
spec-reviewer found that the approach leaned on a signal that does not fire: the flow watcher only emits when the stage changes, so a live document view would go stale on every in-stage edit. Settled by carrying the folder's newest mtime in FlowStage. Lesson: before an approach says "the existing X already does Y", read X — the review read watch.ts, the author had not.
Check: src/renderer/flow/documents.test.ts «document view follows the file live»

## 2026-11-09 · add-flow-documents · 2
Pau asked what happens if he dislikes the spec, since «it goes straight to build». Checking found the real gap: Libretto does stop before code, but its question is a tool call and the hook marked every PreToolUse as working, so Atril would hide the stop and lock the editor exactly when it mattered. W44 fixes the hook. Lesson: when the user describes behaviour that the flow says cannot happen, look for what makes it look that way.
Check: src/main/agent-hook-waits.test.ts «the hook keeps every question and what a permission is for»

## 2026-11-09 · add-flow-documents · 6→7
The document modal never took focus: until the documents loaded, Escape did nothing and Tab left the aria-modal dialog. Fixed: the dialog focuses itself on mount, traps Tab and gives focus back on close; the new test was red first.
Check: src/renderer/flow/documents.test.ts «the modal holds the keyboard before its documents arrive»

## 2026-11-09 · add-flow-documents · 6→7
saveDoc's mtime check and rename are not one atomic step. Not fixed: the contract never promised a lock; the ceiling is now named in the approach's risks.
Check: none — a named ceiling, the contract promised no lock

## 2026-11-09 · add-file-changes · 4→5
spec-reviewer found the scope saying renames show as D + A while the approach said M, plus an undefined «total», a 1 MB cap with no proof, and no rule for whether the diff modal follows the agent. Settled before code (--no-renames, total = lines, F23 for the cap, the modal as a snapshot with Actualizar).
Check: none — spec gaps settled before code; reviewer judgment

## 2026-11-09 · add-file-changes · 6→7
work-reviewer: an untracked symlink was followed to count its lines, and listed names reached git as pathspecs (a file named `a*.txt` pulled `ab.txt` into its diff). Fixed with lstat and --literal-pathspecs; F24 added, its test red on both before the fix.
Check: src/main/flow/changes.test.ts «names are literal and links are not followed»

## 2026-11-09 · add-split-large-branch · 4→5
spec-reviewer: the hook's printout had no way to be observed by the proof, a 0→900 jump was ambiguous, "one git call" contradicted the approach, parallel hooks could both announce, and "orange" had no criterion. Settled by moving the logic into a callable sizeNotice, claims with wx files, W46 pinning both counters, and F25 naming the class.
Check: src/main/agent-hook-waits.test.ts «a big branch is claimed without asking claude»

## 2026-11-09 · add-split-large-branch · 6→7
work-reviewer: the approach said the renderer imports the hook's THRESHOLD while the code pins a copy by test (text fixed); the hook's git calls had no timeout (5 s added, a timeout means no note); claim files are never cleaned (ceiling named — session ids are random).
Check: none — doc text fix and named ceilings; the 5 s timeout has no direct test

## 2026-11-09 · add-language · 4→5
spec-reviewer: the default ("Sistema") contradicted the test default ("es"), Sistema had two sources (window vs main), "every text" had no closing proof, and module constants would freeze the language at load. Settled: main is the one source, the mock is a Spanish Mac, S19 scans for Spanish literals outside t(), constants become functions.
Check: src/preload/i18n.test.ts «no spanish text skips t»

## 2026-11-09 · add-language · 6
Committed the language proofs while red (4acae03), outside the all-green guard adopted earlier today. Labelled as such and followed by the extraction, but the guard exists so the history never holds a red tree; next time keep red tests uncommitted until the code that turns them green.
Check: none — the full suite takes minutes under git load; pre-commit holds typecheck and lint only

## 2026-11-09 · add-language · 6→7
work-reviewer: ui:get could change main's language (Sistema after a macOS change) without rebuilding the menu (fixed); a message already on screen stays in the old language (ceiling named); the hook's own Spanish prefixes stay Spanish (queued as translate-hook-prefixes); "piece of work" read badly (now "workspace").
Check: none — reviewer findings across several fixes; no single check

## 2026-11-09 · add-create-repo · 4→5
spec-reviewer: the create/clone code sat in workspaces' Governs while its criteria were written into settings; GitLab's address and non-401 failures had no rule; S25 borrowed S20's proof; the clone's id collision, existing folder and failure path had no criterion. Settled with spec-workspaces.md (W49–W51), https-only GitLab, a status test and one proof per clone path.
Check: none — spec gaps settled before code; reviewer judgment

## 2026-11-09 · add-create-repo · 6→7
work-reviewer: the public confirmation lived only in the window; forge:open took any https URL; the clone folder took any absolute path; forge requests followed redirects with the token header; git inherited the whole shell environment. All fixed in main (confirmPublic, guards for links and folders, redirect 'error', an env allowlist), W50–W52 amended, tests red first. Also: a reviewer was launched on a red tree (fixture missing snapshotView) — run the gates before launching it.
Check: src/main/forge/guards.test.ts «only links and folders main handed out are accepted»

## 2026-11-09 · add-mr-lists · 4→5
spec-reviewer: M3 contradicted W52 (open only created links), GitLab gives no per-MR line counts, CI states had no mapping, the rail counter needed data before the screen was opened, and the GitLab reviewer filter needed an id the store never kept. Settled before code; W52 amended, reviewer_username used.
Check: none — spec contradictions settled before code; reviewer judgment

## 2026-11-09 · add-mr-lists · 6→7
work-reviewer: M6's network text lacked the period the shared catalog key has (contract aligned with the key); a GitHub pull without head.sha asked /commits/undefined/check-runs and could raise a false forge error (now skipped, CI unknown).
Check: none — mixed reviewer fixes; no test found for a pull without head.sha

## 2026-11-09 · add-mr-scores · 4→5
spec-reviewer: a hung claude would block the queue forever (no timeout), GitLab's /diffs is not a unified diff, a failed diff fetch had no outcome, {detail} could have echoed stderr, and "only mine and review" had no main-side proof. Settled with W53 (stdin + kill), M16, M17 and a per-forge diff recipe.
Check: none — spec gaps settled with new criteria; reviewer judgment

## 2026-11-09 · add-mr-scores · 6
The builder followed the contract's test-file rule literally (`*Test.php` ignoring case), which made latest.php and Contest.java count as tests. The contract was wrong; fixed there and in code (the xUnit suffix is case-sensitive), negatives added to M10's proof, seen red first.
Check: src/main/forge/scores.test.ts «metrics come from the diff alone»

## 2026-11-09 · add-avisos · 6→7
work-reviewer: the baseline keeps one list per URL (listings dedupe, M2), so an MR moving from Mías to Me toca revisar fired a false «Te piden revisión» (fixed: only an MR new to you or merely followed counts; test red first); dev photo listings wrote fake notices into the real avisos.json (fixed); no test covered a forge reconnecting (added).
Check: src/main/notices.test.ts «an MR leaving Mías is merged, closed or gone»

## 2026-11-09 · tour-new-screens · 7
W23 promises a tutorial step per element, but five changes added screens and controls (Nuevo trabajo, Spec/Plan/Construir, MR, Avisos) without a step, and nothing failed: the proof only listed the old targets. Fixed by extending the proof first (red) and the tour; lesson: a change that adds a rail screen or a primary control owes W23 a step in the same change.
Check: src/renderer/tutorial.test.ts «first launch runs the tutorial over every element»

## 2026-11-09 · add-mr-lens-drafts · 6→7
- The contract said «no head: not stored» but not what the window does with drafts nobody can act on; the cold work-reviewer found buttons that always failed. A state the store refuses must be refused before it is shown — or before quota is spent.
- Matching a local repo to a forge project by path alone ignores the host: the same `acme/api` exists on two forges. Compare host and path.
- Left as is (unverified): a POST that succeeds with an unreadable JSON body leaves the draft open, so a retry would post twice. Forges answer 201 with JSON; revisit if it ever shows.
Check: src/main/forge/lenses.test.ts «drafts are kept per commit»

## 2026-11-09 · add-auto-mode · 6→7
- A safety regex written from the spec's own examples missed how agents really push (`bash -c "git push"`, `/usr/bin/git`, `--no-pager`). For a guard, test the realistic false negatives first; a false positive only costs a question.
- A side file written before a step that can throw (the marker before tmux) needs cleanup on that throw, not only on the happy removal.
- Contract slip: replacing the whole criteria section dropped F26; re-count criteria after any section rewrite.
Check: src/main/agent.test.ts «the hook asks before an automatic push»

## 2026-11-10 · add-subagents-view · 6→7
Reviewer asked whether the earlier W62 tmux hang and W66 failure only show in the full run. Investigated: W66 was a race in the test — it asserted the row counts right after `findByText`, before `subagents.get` resolved; failed 3/5 under load. Fixed with `waitFor` (6/6 green). The ~1000 s W62 hang never reproduced in 11 runs and the test caps itself at 30 s, so it was tmux outside the test; no code change. Lesson: a renderer assertion on data from a second async IPC must wait for that data, not for the first render.
Check: src/renderer/flow/subagents.test.ts «a branch shows what its subagent did last»

## 2026-11-10 · add-subagents-view · 6→7
The hook accepted PreToolUse for `Task` as well as `Agent`, but W62 named only `Agent`: code with no outcome. Fixed (assumed: keep it, `Task` is the tool's older name in Claude Code) by amending W62 and making the "sin tipo" call use `Task` in the proof (seen red without it).
Check: src/main/agent-hook-subagents.test.ts «a subagent start records its transcript»

## 2026-11-10 · add-subagents-view · 6→7
Reviewer noted stale pending entries are dropped only on SubagentStart, so an unmatched queue is trimmed by the 20-entry cap alone. Not a violation of W62; no code change.
Check: none — not a contract violation; the 20-entry cap bounds it, no change

## 2026-11-10 · add-subagent-detail · 6→7
Reviewer found nothing against the contract (8 proofs re-run, all green).
Check: none — reviewer found nothing, no correction

## 2026-11-10 · add-subagent-detail · 6
A full-suite gate went red once on `src/main/reply.test.ts` (20 s timeout), a tmux test this change never touched; it passed 3/3 alone and 2/2 in the next full runs. Same family as the ~1000 s W62 hang: a git/tmux call blocking under load. Not patched blind; open question for a change of its own: which call blocks (likely a synchronous `tmuxOut`/`execFileSync` in test helpers or `openWorktree` under parallel files).
Check: vitest.config.ts «maxWorkers»

## 2026-11-10 · add-doctor-install-terminal · 6→7
Reviewer found nothing against the contract (both proofs re-run, green).
Check: none — reviewer found nothing; no mistake to catch

## 2026-11-10 · add-doctor-install-terminal · 6
The builder's first full gate went red with 3 failures, one seen: `src/main/workspaces.test.ts` › «refuses an invalid branch name», a file the change never touched; the rerun was 224/224. Third sighting today of git/tmux tests failing only under full-suite load (with reply.test.ts and the W62 hang): it is a pattern, not noise. Needs its own change.
Check: vitest.config.ts «maxWorkers»

## 2026-11-10 · add-doctor-install-terminal · 7
Adding a `snapshotView()` call to DoctorChip broke three tests whose hand-built `window.atril` lacked it. Fixed in the test mock, not with optional chaining in the app. Lesson: a component that gains a new `window.atril` call must be checked against tests that mock the bridge by hand (`rg "window.atril = "`).
Check: src/main/harness.test.ts «lint refuses a hand-made window.atril»

## 2026-11-10 · fit-flow-panel · 6→7
Reviewer found nothing against the contract (4 proofs re-run, green). Noted Fold.tsx gained role="region" for every fold in the app, outside the approach's file list; kept.
Check: none — reviewer clean; kept scope note is a judgment

## 2026-11-10 · fit-flow-panel · 6
The contract aimed at 1080 px; Pau's window is ~900 px (his screenshots: 2880×1768 at 2x) and the first build still scrolled there. Lesson: take the target size from the person's own screenshots, not from a round number, and look at the photo at that size before the review.
Check: none — choosing the target size from the person's screenshots is judgment

## 2026-11-10 · test infra · 6
Root cause of the day's flaky tmux/git timeouts (W62 hang, reply, workspaces, changes, status, create): vitest ran ~10 workers, each spawning real git and tmux, under a machine load of ~7. A test taking 2 s alone took up to 35 s in the full run. Measured: with `maxWorkers: 4` the slowest test fell to 14 s, zero failures, +15 s wall time; two more full runs green. Lesson: a timeout that only appears in the full run is contention until measured otherwise — time each file in a full run before raising timeouts.
Check: vitest.config.ts «maxWorkers»

## 2026-11-10 · adopt-grafito · 6→7
Reviewer found nothing against the contract (4 proofs re-run, green). Noted `UiState.palette` is optional in the type while main always fills it; kept, the same as other optional ui fields.
Check: none — reviewer found nothing; optional type field kept by choice

## 2026-11-10 · expand-tour · 6→7
Reviewer found nothing against the contract (W23 proof and the i18n scan re-run, green; ~12 text claims spot-checked true).
Check: none — reviewer found nothing against the contract

## 2026-11-10 · expand-tour · 6
The step table written before reading the code said four untrue things (Nueva tarea «crea en Jira», a red rail badge, a live subagent terminal, the 5 h reset). The builder caught them by checking each sentence against its component. Lesson: copy for a tutorial is a claim about the code — write it from the component, not from memory.
Check: none — tutorial copy accuracy is a writer's check against the component

## 2026-11-10 · redesign-connections · 6→7
Reviewer: (1) the Paleta/Tema row labels in Appearance were scope that arrived unasked — kept, recorded here; (2) asked whether folding a row mid-Reemplazar kept `replacing` — it did, so reopening showed the steps instead of Gestionar. Fixed: the row toggle resets `replacing`; case added to «connect guides in three steps» (seen red first).
Check: src/renderer/settings/connections.test.ts «connect guides in three steps»

## 2026-11-10 · fix-ci-with-claude · 6→7
Reviewer found nothing against the contract (3 proofs re-run, green); noted the double-call refusal text («Ya se está enviando a ese trabajo») was not among the decision log's three, which the criterion allows. No real-app photo: no snapshot fake has a failing-CI MR with an agent; the sketch shows it.
Check: none — reviewer clean; no real-app photo available

## 2026-11-10 · quick-replies · 6→7
Reviewer found nothing (3 proofs re-run, green). Before the review the session caught that a failed send kept the buttons disabled (no retry); W76 amended and fixed, seen red first. Unverified on a real Claude Code: that its AskUserQuestion selector takes a typed digit plus Enter — listed under «Sin probar con datos reales».
Check: src/renderer/components/agentcard.test.tsx «the card says sending until the answer lands and offers to send again»

## 2026-11-10 · focus-mode · 6→7
Reviewer: (1) W78's proof tested only the pure table, not main's wiring — a broken isFocused read or replay would pass. Fixed: `createNotifyGate` holds the wiring and its test proves a quieted entry is never replayed (mutation seen red: gate always showing). (2) asked whether «Volver a» survives leaving Trabajo — decided yes, latent focus, logged. (3) a removed remembered workspace kept `returnTo` set — now cleared when the list loses it. Lesson: when a proof is a pure helper, the wiring around it needs its own seam or it is unproven.
Check: none — createNotifyGate is gone from src; the notify wiring in main has no seam a test can reach

## 2026-11-10 · atomic-records · 6
A full-run red («Unexpected end of JSON input» in tmux.test.ts) was a real bug, not load: `writeRecords` truncated then wrote workspaces.json while watchers read it. Reproduced 3/3 with a write/read race test; fixed with temp file + rename (and repos.json, same pattern). Lesson: a parse error in a test is evidence of a race in the code, not of a slow machine — reproduce before blaming contention.
Check: src/main/workspaces.test.ts «a reader never sees a half-written workspaces file»

## 2026-11-10 · agents-overview · 6→7
Reviewer found nothing against the contract (3 proofs re-run, green). Asked whether xterm refits after «Todos» hides it: yes, Terminal.tsx's ResizeObserver fires when the container goes from 0 to its size. No change.
Check: none — reviewer clean; xterm refit question answered, no change

## 2026-11-10 · add-qa-lab · 6→7
Reviewer found nothing (3 proofs re-run, green). Before the review the session added the Android SDK-folder lookup for adb/emulator, and found the test passed or failed depending on the machine (this Mac has ~/Library/Android/sdk): isolated HOME and ANDROID_* in the test. Lesson: a check that reads the user's home needs the test to own that home.
Check: src/main/qa.test.ts «every launch problem comes with its fix» · src/main/paths.test.ts «a test without its own home never reaches the real one»

## 2026-11-10 · pause-agent · 6→7
Reviewer found nothing against the contract (3 proofs re-run). Asked whether a removed workspace leaves its pause mark: it did; dropFiles now removes it (seen red first). Before the review, the builder flagged that Claude Code's idle Notification (~60 s at the prompt) would end a pause; the hook now ignores idle_prompt for the mark and W87 says so (seen red first). Lesson: a mark that a hook clears must name which hook events count, including the ones Claude Code sends on its own.
Check: src/main/pause.test.ts «resuming asks the agent to go on»

## 2026-11-10 · open-work-from-mr · 4→6 and 6→7
Two cold spec reviews caught the first design leaving Libretto's patterns (an Atril worktree under review-project's own; libretto-flow given an MR URL it does not take); redesigned to Libretto's own paths. Work-reviewer found nothing; it asked whether anything treats a review session as a worktree — yes: the panel, documents, Cambios and QA read its folder, the person's copy. Fixed with `flowWorkspace` (W91), and the continue base is now the merge-base with the main line so Cambios shows the whole MR (W89 amended). Both seen red first. Lesson: before wiring a command into a flow, read the command's own file for its inputs and its isolation.
Check: src/main/workspaces.test.ts «a review session never touches git» · src/main/workspaces.test.ts «a review session has no libretto panel of its own»

## 2026-11-10 · cost-per-work · 6→7
Reviewer found nothing (4 proofs re-run). Noted cost.ts keeps in-memory totals of a removed workspace until restart: a few numbers, kept as is. Before the review the session dropped the «≈» in front of «< 0,01 $» (seen red first; W94 amended).
Check: none — cost feature removed (panel and workspace show no cost)

## 2026-11-10 · mr-line-comments · 6→7
Reviewer found nothing (4 proofs re-run). The session caught that the builder's new file, linecomments.ts, was governed by no spec (mr's Governs lists files one by one): added to mr and excluded from workspaces. Lesson: a builder's new file needs a Governs check before landing, not only its tests.
Check: none — spec-drift is Libretto's own script, run at record-work; not vendored in this suite

## 2026-11-11 · work-history · 6→7
Reviewer found nothing (2 proofs and the i18n scans re-run). The builder's mutation check (removing the append's guard turned the test red) is the kind of proof that a «failed append doesn't fail removal» clause needs.
Check: none — reviewer clean; praise of the builder's mutation check

## 2026-11-11 · first-run-setup · 6→7
Reviewer found nothing (W97 proof and ui.ts validation re-run). The builder corrected the contract's «live workspace» to «any workspace record»: the stricter reading would have shown the card beside a sidebar of stopped workspaces. Lesson: «live» is a tmux word in this app; for what a person sees, say «in the list».
Check: none — wording choice for the contract ("in the list" vs "live")

## 2026-11-11 · package-and-sign · 6→7
- The resources test asserted one hook import by name; the hook also imports `branchsize.mjs`, so deleting it would ship a broken hook with a green run. Fixed: the test reads every `from './x'` in the hook and checks each file exists.
Check: src/main/paths.test.ts «resources resolve packaged and in dev»

## 2026-11-11 · package-and-sign · 6→7
- The builder added an ESLint `.cjs` globals block and `electron-winstaller: false` without the contract naming them. Fixed: both named in Scope **In**. Support edits a new dependency forces still go in the contract.
Check: none — contract scope wording; reviewer judgment on support edits

## 2026-11-11 · package-and-sign · 6→7
- Whether electron-builder accepts the config is unproven: nothing may be built here. Not fixed, by design: «sin probar» entry in CLAUDE.md and the checklist in bocetos/instalar.html §4.
Check: none — electron-builder acceptance unverifiable here by design

## 2026-11-11 · ask-card · 6→7
- F35 names a singular form the code had but the proof never exercised (only 2 and 0). Fixed: a case with one other change; forced red once by asserting a wrong text.
Check: src/renderer/flow/panel.test.ts «other changes lead to Libretto»

## 2026-11-11 · ask-card · 6→7
- The reviewer could not confirm the Grafito selectors W105 parses. Checked: both exist verbatim (styles.css:142, :180). No change.
Check: none — reviewer doubt answered by checking; no change

## 2026-11-11 · ask-card · 6→7
- `.quick-replies` CSS suspected dead after the card. Checked: the Pause button in Todos still uses it. No change.
Check: none — suspected dead CSS checked and found live; no change

## 2026-11-11 · panel-c · 6→7
- The change retired the Cambios section, the diff modal and the Checklist button, but only amended F20/F29/F30; F13, F21, F22, F25, F26, F31 and F32 stayed live and contradicted the code. Fixed: each amended in the change. When a change removes a UI part, list every criterion that names it.
Check: none — stale spec criteria after removing UI is spec-review judgment

## 2026-11-11 · panel-c · real app
- jsdom passed while the real window was broken: new step classes reused global `.seg` and `.bar`, and a 3 s poll cancelled a 2.7 s git diff forever. Caught only by driving the real app with Playwright. Every UI change is driven in the real app before landing.
Check: none — only driving the real app shows it; jsdom cannot see global CSS clashes

## 2026-11-11 · subagent-branches · 6→7
- A click fires mouseenter then focus, so "ask once per entry" asked twice. Fixed: an entry is keyed by the branch until leave; a test hovers then focuses and counts one ask (watched red first).
Check: src/renderer/flow/subagents.test.ts «a branch shows what its subagent did last»

## 2026-11-11 · subagent-branches · 6→7
- F28 still said «row» after rows became branches. Amended in the change; the stale panel prose (Subagentes folds) is superseded by F27/F30 amended.
Check: none — stale spec wording amended in the change

## 2026-11-11 · qa-screen · 6→7
- The paste into an agent pane only stripped ESC; ^C, ^D and \r inside a bug body could act before Enter. Fixed: every C0 control but \n and \t is dropped; the hostile-paste test carries them (watched red).
Check: src/main/qa-report.test.ts «a bug reaches the agent pane as one bracketed paste»

## 2026-11-11 · qa-screen · 6→7
- report.json was opened with stat (follows symlinks) while shots used lstat. Fixed: lstat for both; untrusted files are never followed.
Check: src/main/qa-report.test.ts «the qa report is read as untrusted data»

## 2026-11-11 · qa-targets · 6→7
- A device hold survived a dead mobile pane when the same workspace then ran a browser QA, so another workspace was told every emulator was busy. Fixed: a browser launch frees its workspace's holds; test watched red.
Check: src/main/qa.test.ts «each live qa gets its own device»

## 2026-11-11 · qa-targets · 6→7
- lstat on qa.json alone follows a linked `.atril` folder out of the repo. Fixed: the folder is lstat'ed too; lstat every segment an untrusted path crosses, not only the last.
Check: src/main/qa.test.ts «qa status sends the newest screenshots as data urls»

## 2026-11-11 · qa-targets · 6→7
- Targets are kept per repo but a worktree may lack the folder; tmux's raw error would reach the card. Fixed: a missing folder answers «Elegir a mano» before any split; test watched red.
Check: src/main/qa.test.ts «every launch problem comes with its fix»

## 2026-11-11 · plain-errors · 6→7
A test fixed along the way (a race in `boxes.test.ts`) stayed outside the contract and the reviewer flagged it. If a race shows up while building, it goes in the Decision log at that moment, not afterwards.
Check: none — process rule: log a race in the Decision log when found

## 2026-11-11 · plain-errors · 6→7
The initial quota state («aún sin leer») falls into the generic sentence; it fits W20, but a «cargando» state painted as an error is easy to forget when writing sentences per cause.
Check: none — design reminder about a loading state, no check

## 2026-11-11 · login-path · 6→7
Nothing against the contract. Reviewer's doubt: does a fish `$SHELL` join `"$PATH"` with spaces? No: since fish 3, PATH is a path variable and, quoted, it joins with «:». If an odd shell does not, the fixed folders still get in. General lesson: an empty PATH is inherited by every Dock app; any new tool launched from main goes through here.
Check: src/main/login-path.test.ts «a silent or slow shell still adds the usual folders»

## 2026-11-11 · dirty-copy · 6→7
The retry with empty text (plain Claude in a worktree) had no test: a criterion saying «el mismo texto y modo» covers two code branches, and the test only proved one. Added «a blank dirty retry opens plain claude in a worktree».
Check: src/renderer/newwork.test.ts «a blank dirty retry opens plain claude in a worktree»

## 2026-11-11 · ws-errors · 6→7
«Olvidar» never deletes the folder, but its test deletes the folder before forgetting: it could not see a deletion. A «never X» clause needs a case where X would be visible.
Check: none — "never X" clause needs a visible X case: test-writing judgment

## 2026-11-11 · ws-errors · 6→7
`atril:ws:forget` accepts any id, also a live one with its folder; only the window limits it to the broken case. Accepted: it does not touch the folder and the record can be recreated by opening the branch.
Check: none — accepted behaviour decision, nothing to enforce

## 2026-11-11 · model-pick · 6→7
`proposeStart` built the displayed command with an unvalidated model (the one that runs was validated). If two paths build the same command, both go through the same list; now «an unknown effort is refused before anything runs» proves it.
Check: src/main/jira/start.test.ts «an unknown effort is refused before anything runs»

## 2026-11-11 · model-pick · harness
Since `login-path`, the login shell's PATH goes first: a fake `claude` only in `PATH` loses and the tests start the real one (it burned quota on test repos). The harness uses a fake `SHELL` that prepends the doubles; noted in CLAUDE.md.
Check: src/main/rules.test.ts «a test that forgets its fake claude meets a refusal» · scripts/cdp-record.test.ts «the fake shell puts the fake claude first»

## 2026-11-11 · reopen-work · 6→7
Two reopens of the same work at once (reloaded window) both saw «sin sesión»; the second's `catch` killed the first's healthy session and neither came out right. Cleanup after a failure may only undo what that same call created: a lock per id. Proof: «a stopped work reopens where it was».
Check: src/main/workspaces.test.ts «a stopped work reopens where it was»

## 2026-11-11 · reopen-work · real-app test
Killing tmux with a work open froze the whole of Atril: `term:resize` reached a dead pty client, node-pty threw EBADF inside an `ipcMain.on` and Electron showed a modal NSAlert. The tests did not see it because they do not use a real node-pty; it only showed up when testing in the app. W149.
Check: src/main/pty.test.ts «a dead terminal client never throws»

## 2026-11-11 · state-files · 6→7
Accepted without fixing: if `workspaces.json` gets damaged between «Quitar»'s initial check and its final write, the worktree has already been removed and the write fails without overwriting anything. Opening does undo (W146). A window of milliseconds; if it shows up in practice, removing must write the record before deleting.
Check: none — accepted risk, millisecond window; fix deferred

## 2026-11-11 · net-errors · 6→7
W150 said «cualquier error HTTP» and the change only touched the calls on its list: creating a repo (`HTTP <n>` fallback), searching boards, moving to In Progress and passing to Jira still carried the number in the sentence. When a criterion says «cualquier», look for all the calls (`rg "respondió|HTTP \$\{"`) before closing. Fixed; their tests now require the exact sentence.
Check: src/main/net-problem.test.ts «each status and network cause has its sentence and fix (one case per row)»

## 2026-11-11 · net-errors · pending
`forge/scores.ts:225` and `forge/lenses.ts:175` can pass `err.message` to the sentence if what is thrown is not a `Failure`. Goes with the MR redesign.
Check: none — open pending note for a later redesign, nothing to assert yet

## 2026-11-11 · libretto-models · 6→7
The Decision log said the spec's sentence «la copia es `171db90`» changed, and the commit did not touch it: a decision that names a change to the living spec is made in the same commit, not left to `land.py`.
Check: none — spec/commit bookkeeping decision, judgment at review

## 2026-11-11 · net-errors · after landing
`qa-report.test.ts` still expected «400» in the sentence: `net-errors` changed `libretto.ts` and I did not run the tests of its users. When changing a shared sentence, `rg` the old text in `*.test.ts` before landing.
Check: none — process habit (rg old text before landing); the suite itself catches it

## 2026-11-11 · repo-gone · 6→7
Nothing against the contract. Accepted: removing a repo reads `workspaces.json` and then writes `repos.json` with no lock; a work opened right in between would point to a removed repo (W155 would say so on use).
Check: none — accepted unlocked race between two state files

## 2026-11-11 · term-attach · 6→7
«Never rejects» was proven only in `pty.attach`; the IPC handler read the list with the strict reader and would reject with a damaged `workspaces.json`. An IPC that only shows uses `listWorkspacesOrNone` (W145).
Check: src/main/state.test.ts «a damaged workspaces list blocks every change and writes nothing»

## 2026-11-11 · fast-panel · 6→7
Replying, quick replies and pausing decided «alive» with tmux's 1 s snapshot because `listWorkspaces` started using it: a shared reader that gets cheaper also changes whoever acts. Actions read the record and ask `has-session` directly.
Check: none — no test pins that actions bypass the 1 s snapshot; design note

## 2026-11-11 · fast-panel · 6→7
The plan cache read the checklist before its `stat`: an edit in between stored the old plan under the new key. First the key, then the read.
Check: src/main/flow/boxes.test.ts «a new commit or checklist edit plans again»

## 2026-11-11 · fast-panel · measurement
On Pau's Mac each process costs ~125 ms at rest and 300–800 ms under load (not git: `/usr/bin/true` 3 ms, git does 6.5 ms of work; probably antivirus). Before/after with 4 works: boxDiff 3.9–5.3 s → 1.5–1.8 s; repeated boxes 4.7–6.3 s → 1.6 s; at rest 11 → 5 processes/s. Left: launch nothing if the file watcher says nothing changed.
Check: none — one-off performance measurement

## 2026-11-11 · grafito-you · 6→7
I changed `--run` to grey for the «trabajando» label without looking for who else used it: the unread notice dot, the search selection, the current step and «conectado» lost the accent. Before changing a token, `rg "var(--token)"`; if the change is for a single place, a new token.
Check: none — process habit (rg var(--token) before changing a token)

## 2026-11-11 · diff-header · 6→7
Removing the header exposed that `diffLine` coloured any `--- x` as a header, also a deleted line; and a rename with no changes was left blank. A text test does not see classes: if the change is about how it looks, the test looks at the markup.
Check: src/renderer/flow/difftext.test.ts «a box diff starts at its first hunk»

## 2026-11-11 · quiet-panel · 6→7
A watcher that failed (an `fs.watch` error or `rev-parse` down once) stayed dead in its slot forever and that work computed on every turn. A resource that fails is replaced on the next request, not kept. Accepted without fixing: the wall clock going backwards lengthens the 30 s cap; a work no longer in the list keeps its watcher until the fifth pushes it out.
Check: src/main/flow/quiet.test.ts «watchers are bounded and close with their work»

## 2026-11-11 · quiet-panel · measurement
With 4 works: repeated boxes 1.6 s → 0–1 ms; returning to a work 2.4 s → 62 ms; at rest 5 → 2.2 processes/s. Left: the first visit (~6 s, cold plan) and the open box's diff, which repeats every 3 s.
Check: none — one-off performance measurement

## 2026-11-11 · flow-empty · 6→7
«Never blank» was proven with «leyendo» and with the early phases, but `null` (main says «no flow», e.g. a review) still left the tab empty. For a «never X» promise, enumerate every value that can arrive, not just the example's.
Check: src/renderer/flow/flowempty.test.ts «before the checklist the panel says why there are no boxes»

## 2026-11-11 · lessons-first · 6→7
The criterion named three places (open, reopen and the «Empezar» command) and two link types, but the tests covered only the linked file and not the displayed command. Each clause of a criterion with «y» needs its case.
Check: src/main/agent.test.ts «lessons are pointed out only when the repo keeps them» · src/main/workspaces.test.ts «a new or reopened work is told about lessons only with a real file»

## 2026-11-11 · lessons-first · after landing
`LESSONS_NOTE` is Spanish without `t()` and broke «no spanish text skips t» (src/preload/i18n.test.ts), which I did not run. A text for the model carries `// i18n-ignore` with its why; and when changing main, run both language tests, not just one.
Check: src/preload/i18n.test.ts «no spanish text skips t»

## 2026-11-11 · qa-to-mr · 6→7
The builder widened `threads.reply`'s answer (another capability's, mr) and there was no `spec-mr.md`: the new shape would never have reached the MR spec. If a change touches a file governed by another capability, its delta goes in the same change. Accepted pending: what the QA agent writes in notes and steps is published as is; there is no preview before «Publicar en la MR».
Check: none — contract bookkeeping (delta in the owning spec); reviewer judgment

## 2026-11-12 · notify-core · 6→7
A numbered reply from the Mac turned every refusal of `answerAgent` into «ese trabajo ya no está», although the work still existed (N3 allows that sentence only for a vanished work or pane). A result type with three outcomes was squeezed into two. Fixed with `fromAnswer`, which keeps the refusal's own sentence; proved by «only a vanished work reads as gone» and «a refused numbered reply says why, not that the work is gone».
Check: src/main/reply.test.ts «only a vanished work reads as gone» · src/main/notify.test.ts «a refused numbered reply says why, not that the work is gone»

## 2026-11-12 · notify-core · 6→7
Two docs files from other work (`bocetos/qa-real.md`, `bocetos/dogfood-juegos.md`) rode in the change's range because they were committed on its branch before the build. Harmless, but a reviewer cannot tell them from scope creep. Commit unrelated docs on their own branch or say in the change which ones ride along.
Check: none — commit hygiene of unrelated docs; reviewer judgment

## 2026-11-14 · notify-ui · 6→7
The test-notice animation and the «not at Mac» dimming shared one ternary, so after the first «Probar un aviso» the banner was never dimmed again (S42). Two independent states folded into one class expression; the S42 test never pressed the test button first. Fixed by composing the classes separately; «testing a notice says where it went» now hovers a list type after a test.
Check: src/renderer/settings/notifications.test.ts «testing a notice says where it went»

## 2026-11-14 · notify-ui · 6→7
`App.tsx` and `Problem.tsx` changed for V6/V15 and S45 but the scope's «In» did not name them. When a criterion needs a shared component, name it in the contract as the box is cut.
Check: none — scope naming in the contract; reviewer judgment

## 2026-11-14 · terminal-read-only · 6→7
The hook dropped `kind: 'question'` when any Notification arrived while an `AskUserQuestion` waited, so the card fell back to «Sigue» (pasting the continue sentence into the selector), Automático stopped answering, and a `permission_prompt` turned «Permitir» into option 1. The test fired that exact sequence but only asserted the state after the later Stop. Fixed: a Notification while a question waits keeps it a question; «the hook keeps every question…» now asserts the in-between state after a plain and a permission Notification. Assert every intermediate state a sequence passes through, not only the last.
Check: src/main/agent-hook-waits.test.ts «the hook keeps every question and what a permission is for»

## 2026-11-14 · terminal-read-only · 6→7
A failed «Separar en MRs encadenadas» and a failed card answer showed the bare error in a span, outside the error rule (what happened, what it stops, one fixing button). The composer already used `Problem` for the same failure. Fixed: both use `Problem` with «Volver a intentar», proved in changes.test and agentcard.test (seen red without the fix). A new send path copies the error shape of the sibling that already exists.
Check: src/renderer/flow/changes.test.ts «a large branch offers to split it from the warning» · src/renderer/components/agentcard.test.tsx «a card answers by mouse and by number keys»

## 2026-11-14 · terminal-read-only · 6
With a `tmux attach -r` client on the session, tmux 3.7 refuses every `send-keys` («client is read-only»): answers, pause and the Enter after a paste all stopped, while every unit test passed because none attached a read-only client. Only the real-app drive found it. `tmux.ts` falls back to `paste-buffer -r`; «keys reach a pane that a read-only client watches» attaches a real `-r` client. When a change alters how a tmux client attaches, test sending keys with that client attached.
Check: src/main/tmux.test.ts «keys reach a pane that a read-only client watches»

## 2026-11-16 · mr-page · 6→7
GitLab's assembled diff (`fetchDiff`) always wrote `--- a/` and `+++ b/` headers, so a deleted `proposal.md` on GitLab still counted as the MR's contract (M46); only GitHub's real diff carried `/dev/null`. Fixed by writing `/dev/null` from GitLab's `new_file`/`deleted_file`; page.test now holds a GitLab deleted and added proposal. When one forge's data is rebuilt to look like the other's, test the rule on both.
Check: src/main/forge/page.test.ts «the page reads the diff, reviewers and contract of a listed mr»

## 2026-11-16 · mr-page · 6→7
The reviewers branch rethrew anything not a `Failure`, so a 200 with a non-JSON body (a proxy page) failed the whole MR page instead of its card (M46). Fixed: any reviewers error becomes the card's problem; page.test feeds an HTML body (seen red). A «fails only its part» rule has to catch every error of that part, not just the typed ones.
Check: src/main/forge/page.test.ts «the page reads the diff, reviewers and contract of a listed mr»

## 2026-11-16 · mr-page · 6→7
A thread on a cut or unsent file went to Conversación with «Esa línea ya no está en el diff», which is false: the line is in the MR, only not drawn (M47). Fixed: it stays with its file. Placing rules for drafts already handled cut files; threads were not given the same case.
Check: src/renderer/mr/page.test.ts «threads and drafts sit on their lines»

## 2026-11-16 · mr-page · 6→7
Not fixed, reported: a lens review waiting behind a score reads «Revisando…», not «En cola» (M45). Main never sends the review's queue state to the window; the behaviour predates this change and M45 may mean only scores.
Check: none — reported gap, behaviour predates the change; no fix made

## 2026-11-20 · refine-request · 6→7
A dev-only snapshot view and a seed prop went into `App.tsx`, outside Scope «In», with no line saying so. Photo plumbing is scope too: name it in Scope when the box that needs the photo is cut. Fixed: added to Scope and the Decision log.
Check: none — scope naming for dev-only plumbing; reviewer judgment

## 2026-11-20 · refine-request · 6→7
`withAnswers` trimmed the end of the request when answers were present, while I30 says «the request as typed». Small helpers that tidy input drift from criteria that promise verbatim text. Fixed: no trim, and a case with trailing spaces in the I30 test.
Check: src/renderer/inbox/refine.test.tsx «the fixed questions add their answers to the request»

## 2026-11-20 · refine-request · 6→7
`is_error !== false` sent any exit-0 JSON without `is_error` (and `null`) to detail `is_error`, against W209's mapping. Copied from `scores.ts`, which has the same shape and is not fixed here (M16 owns it). Fixed in refine.ts with `null` → json and missing questions → schema, both tested.
Check: src/main/refine.test.ts «a failed ask says why and runs one at a time»

## 2026-11-20 · refine-request · 6→7
I30 covers both dialogs and both «Lanza» templates; its proof drove only «Nueva tarea» with the flow template. A criterion naming two surfaces needs each one driven once. Fixed: a test for «Nuevo trabajo» in Automático with the composed text.
Check: src/renderer/inbox/refine.test.tsx «nuevo trabajo in automatic mode launches the composed text too»

## 2026-11-20 · refine-request · harness
A gate hung ~10 h overnight: killed runs left `atril-test-*` tmux servers alive and the next suite never got past RUN. The gate script now kills leftover test servers first and wraps each suite in a hard `alarm` (30 min, rerun 15 min).
Check: none — gate script lives outside the repo; a hung overnight run needs a real machine

## 2026-11-20 · harness-ladder · harness
Two rules moved from prose to `pnpm lint` (W210, W212). Files under `src/renderer` and `src/main` (tests apart) can no longer import from each other: they talk through preload. Outside `paths.ts`, `trust.ts` and `qa.ts`, code in `src/main` can no longer call `homedir()` or read `process.env.HOME`. The home rule replaces «2026-11-09 · fix-test-home-leak · 6» (every module resolves the home through one function) and the home half of «2026-11-10 · add-qa-lab · 6→7». Both are proved by `src/main/harness.test.ts`, which lints one text that must fail and one that must pass against the real config.
Check: src/main/harness.test.ts «lint refuses an import across main and renderer» · src/main/harness.test.ts «lint refuses homedir outside paths»

## 2026-11-20 · harness-ladder · harness
`pnpm lint` now refuses any assignment to a member named `atril` outside `src/renderer/mockApi.ts` (W211). A test with its own stubs passes them as `mockApi({}, undefined, over)`: they are laid over the full mock, so a component that gains a new `window.atril` call no longer breaks tests whose mock lacks it. Ten tests were migrated, changing only their setup line. This replaces «2026-11-10 · add-doctor-install-terminal · 7» (hand-built `window.atril` missing `snapshotView`, check every hand-made mock). `over` is typed loosely on purpose: `components/terminal.test.tsx` stubs `term.input`, a member the API no longer has, to prove that nobody calls it.
Check: src/main/harness.test.ts «lint refuses a hand-made window.atril»

## 2026-11-20 · harness-ladder · harness
A commit with red typecheck or lint can no longer go in (W213, W214). The `prepare` script sets `core.hooksPath` to `.githooks`, and `.githooks/pre-commit` runs `pnpm -s typecheck` and `pnpm -s lint` with `set -e`, in about 5 s. This replaces the typecheck and lint half of «2026-11-09 · add-atril-core · 8» (a gate inside an `&&` chain that always returned 0), «2026-11-09 · add-agent-activity · 6» (two commits in a row while red) and «2026-11-09 · add-language · 6» (proofs committed while red). The test half still depends on the gate: the hook does not run the suite, which takes more than 10 min under load.
Check: src/main/harness.test.ts «the pre-commit hook stops a red commit» · src/main/harness.test.ts «prepare points git at the hooks»

## 2026-11-20 · harness-ladder · 6→7
`no-restricted-imports` with `**/main/**` missed `'../main'`, a directory import that resolves to `src/main/index.ts`. A glob boundary needs the bare directory too (`**/main`). Fixed, with that case in the test.
Check: src/main/harness.test.ts «lint refuses an import across main and renderer»

## 2026-11-20 · harness-ladder · 6→7
The `window.atril` rule was scoped to `src/**` while W211 says any file; `test/setup.ts` slipped through. Scope a rule by the criterion's words, not by where the offenders happen to live today. Fixed: `**/*.{ts,tsx}`.
Check: src/main/harness.test.ts «lint refuses a hand-made window.atril»

## 2026-11-20 · harness-ladder · 6→7
A call-site selector (`callee.name='homedir'`) misses `import { homedir as h }`. Ban the import specifier as well as the call. Fixed: `ImportSpecifier[imported.name='homedir']`.
Check: src/main/harness.test.ts «lint refuses homedir outside paths»

## 2026-11-20 · harness-ladder · harness
Every full gate in this change failed 12–14 tmux/git tests under load and passed them alone on rerun. The gate is green but twice as slow; queue: run the tmux/git files in their own vitest project with fewer workers.
Check: none — gate slowness under load; a queued infra improvement, not a regression

## 2026-11-20 · mr-page-wide · 6→7
Renaming a test that other criteria cite (M5, M23) leaves dead proofs in the live spec once only the amended criterion lands. Before renaming a proof, `rg` its name in `.agents/specs/`. Fixed at landing.
Check: src/main/rules.test.ts «every proof names a test that exists»

## 2026-11-20 · mr-page-wide · 6→7
The contract's Prior decisions still said «↑/↓ o K/J» after the spec review moved to J/K only; the durable line is the one that outlives the change, so it must be re-read after every contract fix. Fixed.
Check: none — durable contract wording after a spec review; reviewer judgment

## 2026-11-20 · mr-page-wide · 6→7
The outcome «nada se monta encima de otra fila» was checked on a photo that stayed in the scratchpad. A photo that proves an outcome goes in the commit. Fixed: `bocetos/novedades/mr-bandeja.png`.
Check: none — evidence habit (commit the photo that proves an outcome)

## 2026-11-20 · mr-page-wide · 6→7
Tour text and two test helpers changed outside Scope «In»; they followed from M43 but were not named. Fixed: listed in Scope.
Check: none — scope naming in the contract; reviewer judgment

## 2026-11-20 · skills-list · 6→7
K5 said «one test holds every clause» but the builder split the no-repo case into its own uncited test. When a criterion names one test, every clause goes in that test or the criterion names both. Fixed: folded into the cited test.
Check: src/main/rules.test.ts «every proof names a test that exists»

## 2026-11-20 · skills-list · 6→7
K6's empty-filter and «aún no tiene skills propias» clauses were proven only in uncited tests. Same rule as above. Fixed: folded into «search and filter narrow the cards».
Check: none — a clause proven only by an uncited test is a judgment the cold spec and work reviews make

## 2026-11-20 · skills-list · 6→7
A screen that reloads on a selector change took every reply, so a slow reply for the previous repo could land under the new one. Any `.then(setState)` keyed on a choice drops replies from a superseded choice. Fixed: K11 and its test, forced red without the guard.
Check: src/renderer/skills/skills.test.tsx «a late reply for the previous repo is dropped»

## 2026-11-23 · skills-toggle · 6→7
The K11 lesson was applied to `load()` but not to the write's answer: a reply for one repo could still land under another while a write was pending. A guard for stale replies covers every `setData`, not only the first one found. Fixed: K18, selector disabled while writing.
Check: src/renderer/skills/skills.test.tsx «the repo cannot change while a write is pending»

## 2026-11-23 · skills-toggle · 6→7
Atomic write (`tmp` + `rename`) onto a symlinked settings file replaces the link with a plain file and silently cuts a dotfiles setup. Writing a file the person owns resolves `realpath` first. Fixed: K13 clause and test, forced red.
Check: src/main/skills/skills.test.ts «set writes one key in the file that decides»

## 2026-11-23 · skills-toggle · 6→7
`revealFile` mapped any unknown origin to `personal`, so an `atril` ref revealed the user's settings although K12 gives it no `writesTo`. Map only the origins the contract names, refuse the rest. Fixed.
Check: src/main/skills/skills.test.ts «set refuses and leaves the files alone»

## 2026-11-24 · skills-editor · 6→7
A guard that clears the dirty flag must also end the state that was dirty: «Nueva skill» discarded the changes but left the editor open with the text, so later exits no longer asked and the text was lost. When `next()` does not unmount the editor, discarding closes it. Fixed and forced red.
Check: src/renderer/skills/skills.test.tsx «leaving with unsaved changes asks first»

## 2026-11-24 · skills-editor · 6→7
Creating a skill was refused when only a command had that name, though K21 names skills; a check over a list keyed by name filters by every field the criterion names (`kind`). Fixed.
Check: src/main/skills/skills.test.ts «create makes a new skill and refuses a bad or taken name»

## 2026-11-24 · skills-editor · 8
Second time a test name with `\'` broke its spec-drift citation (also in skills-list). Prettier keeps single quotes with an escaped apostrophe, and spec-drift reads the literal text. Builders write such names in double quotes; landing runs spec-drift before committing, not after.
Check: src/main/rules.test.ts «every proof names a test that exists» · src/main/rules.test.ts «no test name escapes an apostrophe»

## 2026-11-24 · skills-plugins · 6→7
The plugin-name regex allowed a leading `-`, so `-y@x` passed validation and reached the CLI as a positional that could read as a flag; the "bad input" test only failed because of a trailing space. A regex guarding a CLI positional starts with an alphanumeric, and each bad case in the test fails for the reason it names. Fixed in contract and code.
Check: src/main/skills/plugins.test.ts «a failed plugin action says why and bad input runs nothing»

## 2026-11-24 · skills-plugins · 6→7
Success was "not failed" instead of "`outcome` is `ok`", so exit 0 with `{}` showed «Instalado». A success check names the success value. Fixed with tests.
Check: src/main/skills/plugins.test.ts «a failed plugin action says why and bad input runs nothing»

## 2026-11-24 · skills-plugins · 6→7
A decision log line said a test covered the catalog read during an action; none did. Fixed: asserted.
Check: none — a decision-log wording slip, fixed once by asserting

## 2026-11-24 · skills-plugins · 6→7
`undefined === undefined` matched a `local` install without `projectPath` when no repo was picked, offering buttons main would refuse. Comparisons against an optional lookup guard the lookup first. Fixed, forced red.
Check: src/renderer/skills/skills.test.tsx «update and remove a plugin from its bar»

## 2026-11-25 · skills-usage · 6→7
- The cold reviewer found nothing. Looking at the photo turned up two failures the tests took as fine because the contract allowed them: Atril's skills counted as «candidatas a apagar» (they are not switched off one by one) and a single use said «1 veces». Rule: look at the photo against what the person will read, not only against the criterion; the singular and what cannot be touched go in the contract from the start.
- The text filter before `JSON.parse` looks for `"name":"Skill"` without spaces: checked against a real session of this project (Claude Code writes compact JSON). If one day it counts 0, look here first.
Check: src/renderer/skills/skills.test.tsx «the detail shows the last 14 days of use»

## 2026-11-26 · crash-reports · 6→7
- The work reviewer fed the scrubber real-looking input and found what the per-pattern test missed: quoted text survived in the stack (V8 repeats the message on its first line), bare hostnames (`jira.acme.corp`) and paths with spaces leaked, short `password=` values stayed, a damaged `crash-sent.json` silently stopped all sending, and the e-mail regex took ~300 ms on 16 KB. Rule: a scrubber is proven by adversarial inputs and a timing case, not by one example per pattern; anything whose output leaves the machine is cut before it is scanned.
- Pau changed the delivery three times (PR from a branch → fork → issue turned into a PR by a repo workflow) once the repo was going public. Rule: settle visibility and who has write access before designing anything that writes to a forge.
Check: src/main/crash/report.test.ts «scrubs paths, tokens, mails, hosts and keys from a report»

## 2026-11-26 · add-agent-harness-evals · 6→7
- The work reviewer found the contract's last outcome unmet: the one real proof run (add-coupon × 2 on haiku) scored 0 of 2 with no skill called, so the `/libretto:libretto-attacca` prefix is unconfirmed in `-p`. The fake claude proved every path except the one the whole eval depends on. Rule: when the premise of a tool is "a real X does Y", the first real run must check that premise before anything is scored, and the report must show it (`skills called`); a green suite against a fake proves the plumbing, not the premise. Reported as not fixed: the prefix is Pau's call.
- The reviewer asked whether the empty `.agents/specs/evals/spec.md` skeleton is intended. It is: `land.py` fills it at landing. Rule: a new capability's skeleton is created with its `Governs:` line in phase 2 and says so in the change document, so a cold reader does not read it as a missing spec.
Check: none — premise of a real claude run; only a real run shows it

## 2026-11-26 · add-pr-qa-pictures · 6→7
- Box 4 still said «Before by ancestry» after the stop moved «Antes» to «a recorded MR the forge reports merged» (squash merges break ancestry). A fix at the stop rewrites every line that named the old mechanism, checklist included. Fixed.
- The reviewer could not see that a 15 s OCR timeout ends «unreadable», nor that «Publicar sin imágenes» with every picture blocked posts the comment: both were proven (a runner answering 124 in W243's test; `publish(ID, token)` with all rows blocked in W250's), but only inside longer tests. A clause proven deep in a test is a clause a reader misses: name it in a comment above the assertion. Already true; nothing to change in code.
Check: none — reviewer judgment about where proof lives and an empty skeleton

## 2026-11-26 · add-pr-qa-pictures · 6
- The drive script connected over CDP to port 9333, which another Atril instance with the person's real workspaces was already using; it clicked «QA» there before the mistake showed. Before driving the real app, check that the CDP port is free (`lsof -iTCP:<port> -sTCP:LISTEN`) and pick another; never assume the port Atril's docs use is yours.
Check: none — dev-time drive hygiene about a port; later enforced, see the CDP lessons

## 2026-11-26 · enforce-written-rules · arnés
Two written rules moved from CLAUDE.md to hooks (W230–W234). The work-identifier scan before a push is `.githooks/pre-push`; it scans the tip tree of each pushed ref, drops blank lines from the private list (a blank pattern matches every line), ignores only `pnpm-lock.yaml` lines that contain `integrity:`, and refuses the push when the scan itself fails. «Never `pnpm build`» is a PreToolUse guard in `.claude/settings.json` (`.claude/hooks/no-build.sh`, exit 2 with one line). This replaces the prose rule in CLAUDE.md «Puertas» and the «Antes de cada push» scan (including the note that a lock `integrity` hash can match by chance). CLAUDE.md lost its per-branch history and went from 14474 to about 5300 bytes, with a test (W235) that keeps it under 7000. Known ceilings: an identifier added and removed inside one push passes; `pnpm -C dir build`, `sh -c "pnpm build"` and other build entry points pass the guard; `git push --no-verify` is the person's own choice.
Check: src/main/harness.test.ts «the pre-push hook refuses a work identifier» · src/main/harness.test.ts «the build guard denies pnpm build» · src/main/harness.test.ts «CLAUDE.md stays a short brief that points at the hooks»

## 2026-11-26 · enforce-written-rules · 6→7
Reviewer found nothing against the contract (the six proofs W230–W235 re-run, 11/11 in harness.test.ts, green). It did not re-run the forced-red mutations; the builder did (chmod -x, no `sed`, every git-grep error read as no match, broken guard regex, wrong matcher, guard that never denies) and each turned the named test red. Not exercised: the guard inside a live Claude Code session; the test runs the registered command with `sh -c` and `CLAUDE_PROJECT_DIR` set, as settings.json names it.
Check: none — reviewer report; nothing found against the contract

## 2026-11-26 · english-source · 6
A «forced red» went by green because `sd` with `^` matched nothing and the file never changed. Check the diff of the sabotage (`git diff --stat`) before reading the test's verdict; a red you did not see happen is not a red.
Check: none — a one-off sabotage mistake caught by checking the diff

## 2026-11-26 · english-source · 6
Three tests read Spanish through an identity `t` (`(es) => es`) and a production export `STEPS` did the same. Flipping the keys broke them, not the catalog. When the source language of a text changes, grep for identity `t` helpers, not only for `t('…')` calls.
Check: none — one-off migration to English; identity t helpers are gone

## 2026-11-26 · fewer-go-on-cards · 6→7
Reviewer found nothing against the contract (27 proofs re-run, all green). Before the review the build caught two gaps itself: a Stop with an unanswered question would have become `done` (W228 added, the ask said «no pending question or permission»), and four older proofs assumed every Stop is `needs-you` (W26 and W87 amended in the change, the tests updated, not weakened).
Check: none — reviewer report; nothing found against the contract

## 2026-11-26 · fewer-go-on-cards · 6→7
Second, bounded review of the why-card box (25a000f...HEAD): nothing found, 6 proofs re-run green. Worth keeping: after this change a «Sigue» card only shows at the keep-going cap or after a pending wait, so the loop wording mostly arrives together with the cap; a loop in Automático is still pressed up to 3 times before its card.
Check: none — reviewer note about future wording, no defect

## 2026-11-26 · skills-dense · 6→7
The box claiming «at least 20 whole rows on the photo» was ticked on a photo of the top of the screen, which shows 15. The drive script had counted 23 on a scrolled view that was never kept. The photo that proves a number is the one the count was taken on. Fixed: a second photo, scrolled, 21 rows counted by the same script (local `bocetos/`, out of git since 26 Nov).
Check: none — a photo count tied to a one-off screenshot in local bocetos

## 2026-11-26 · skills-dense · 6→7
Replacing the whole groups block with the «Nada se llama» message also removed the «Plugins» line, which K40 says always shows. An empty state that swaps out a container takes along everything in it that is not a result. Fixed: the message sits above the groups; a test searches «zzz» and finds «Añadir plugin» (seen red first).
Check: src/renderer/skills/skills.test.tsx «groups fold, plugins start folded, a search opens what matches»

## 2026-11-26 · skills-dense · 6→7
The docs said 203 example items while the contract and seed say 171: the heading adds Atril's own 32. A number in a doc names what it counts. Fixed in novedades and the decision log.
Check: none — a documentation number fixed once; prose accuracy

## 2026-11-26 · skills-dense · 6→7
The «Resumen» label on the tile group arrived without a criterion; it exists because the tiles and the filter buttons share names. Kept and logged in the decision log.
Check: none — a label decision logged; no mistake to detect

## 2026-11-26 · skills-dense · real app
The first drive connected over CDP to another session's Atril on the same port and read Pau's real skills (heading 169). Its photo was deleted before anything was committed. Every drive now uses its own port, checks the port is free first, and stops unless a seeded example row is on screen. And the bottom quota bar shows the real account's numbers: photos are cropped above it.
Check: scripts/cdp-drive.test.ts «ignores the pages of another Atril»

## 2026-11-26 · skills-dense · 1
I told Pau his brief was wrong («there is no `i18n-es.ts`») after checking only this branch, which was 46 commits behind `origin/main`, where English had become the source language. The brief was right. Before contradicting a claim about the repo, `git fetch` and check `origin/main`, not the worktree.
Check: none — a wrong claim about the repo from a stale checkout; agent habit

## 2026-11-26 · repo-harness · 6→7
- `skills` counted at most 300 entries (a guard against a huge folder) but the contract said «the number of skills», so a repo with 301 showed 300 with no word about it. Fixed: the cap is in W280 and a 301-skill case asserts 300 (forced red by removing the slice). A guard the builder adds against hostile input goes into the criterion in the same edit.
- The 1 MB cap was checked on `stat` and then the whole file was read, so a file that grew in between slipped past it. Fixed: read at most cap+1 bytes through the open handle and refuse when more came back. A size cap is on the bytes read, not on an earlier metadata call. Not provable by a test (a race): the oversize cases still cover the path.
- A `CLAUDE.md` that exists but cannot be read made `memory` fall through to `AGENTS.md` or a gap, against «`CLAUDE.md` wins when both are files». Fixed: it is found with its name and no count (W280, test with a mode 000 file, forced red).
Check: src/main/repoharness.test.ts «context items read CLAUDE.md or AGENTS.md and the skills folder»

## 2026-11-26 · repo-harness · real app
- Port 9333 for `ATRIL_CDP_PORT` was already taken by another Electron (the person's own Atril, being driven by another session), so my dev app could not open its debugger and `connectOverCDP` attached to THAT window instead. I only read its text, but the next step would have been clicks. Before attaching, check `lsof -iTCP:<port> -sTCP:LISTEN` belongs to a process under this worktree's `node_modules`, pick an unlikely port, and confirm the page (`Sin conectar`, the sample repo ids) is yours. Stop your own app by `pkill -f '<this worktree>/node_modules'`, never a global `pkill -f "electron-vite dev"`: other worktrees run theirs too.
Check: src/main/cdp.test.ts «refuses a port another Atril holds»

## 2026-11-26 · repo-harness · 6
- `spec-drift --anchors` read `Proof: file "name"` with the quotes as part of the name and called every citation broken; the working form is `Proof: file name` with no quotes (the form the older criteria use).
- Main speaks Spanish by default (`lang.ts`), so a detail like «142 lines» built in main would have shown English-keyed text untranslated in tests and Spanish in the app. Items now carry names and numbers only and the window writes the sentences through `t()`.
- A criterion that said «one test holds every clause» grew to five clauses once the card was built, and the tests followed the clauses rather than the criterion. Cut the criterion when the tests split (W286 → W286, W288, W289, W295) instead of citing a test that no longer holds them.
Check: src/main/rules.test.ts «every proof names a test that exists»

## 2026-11-26 · fix-cdp-isolation · 6
- A fresh worktree has no Electron binary (`Error: Electron uninstall`, exit 1): a drive that expects «exit 1» reads that as the guard working. Before believing an exit code, read the log line that proves the cause (`atril: ATRIL_CDP_PORT … refusing to start`, plus Chromium's `bind() failed`). `node node_modules/electron/install.js` installs the binary; `pnpm install` does not.
- The hidden probe window of the CDP gate was the only window: destroying it fired `window-all-closed` → `app.quit()` before the real window existed. The unit tests were green and the first free-port drive «worked» because it read the target list before the app died. Drive until the real window shows, then check the app is still alive seconds later (W331).
- Seen three times as prose (`add-pr-qa-pictures`, `skills-dense`, `repo-harness`) and now enforced: a busy `ATRIL_CDP_PORT` makes a dev Atril exit 1, and `attachVerified` refuses any browser whose pages lack the launch token. Stop a drive with `pkill -f "$PWD/node_modules"`, never `pkill -f "electron-vite dev"` (other worktrees run theirs).
Check: src/main/cdp.test.ts «retries then exits on a port another Atril holds» · src/main/cdp.test.ts «index keeps running when the probe closes before the first real window»

## 2026-11-26 · fix-cdp-isolation · 6→7
Reviewer found nothing against the contract (12 proofs re-run, typecheck and lint green). It did not drive the real app, so the busy-port exit and the free-port start rest on the builder's own drive (logged above); that drive is what found W331, which no unit test would have.
Check: none — reviewer report; nothing found against the contract

## 2026-11-26 · work-vs-main · 6→7
Reviewer found nothing against the contract (17 proofs re-run, typecheck and lint green); it read the main-side diffs, not the renderer ones. Before it, the cold spec review caught that W310's «ids both works define» would have made every pair clash on change documents already on main: a work's ids are only those its base does not define. A rule that compares two branches compares what each added, never what they share by ancestry.
Check: none — reviewer report; the pair rule is a spec decision

## 2026-11-26 · work-vs-main · real app
The shared-ids line passed its test and, at the sidebar's width, cut the id itself («…que feat/b: W30…»). Text that ends in the one value it exists to show gets that value first, so an ellipsis eats the context and not the point. Seen only in the real window.
Check: none — layout of a string in the real window; only a real drive shows it

## 2026-11-26 · work-vs-main · 1
This work was itself created from a stale local checkout (the bug it fixes, #11): reset onto origin/main before anything else. Until this change lands, a work started from «New work» should `git fetch` and check `git log origin/main..HEAD` before building.
Check: none — a stale local checkout; agent habit

## 2026-11-27 · finished-means-finished · 6→7
Reviewer found nothing against the contract (5 proofs re-run, typecheck and lint green). Before it, the cold spec review caught that «no Go on» in W336 could never fail (W313 already hid the card) and that W334 joined two promises on one proof; and the builder found the W334 test passing for the wrong reason: an Automático work is turned `working` by its own «Sigue», so it is never reminded and the idle clause was untested. A manual work now carries the reminder clause (seen red). When one test holds a clause per mode, each clause needs a work in the mode that reaches it.
Check: none — reviewer report plus a mutation habit; no check to link

## 2026-11-27 · finished-means-finished · 1
Issue #4 was filed before work-vs-main's W313, so half of what it describes (the card) was already fixed in the window; the rest lived in main, which read the stale state file. When an issue predates a landing that touched the same path, re-read the issue against `origin/main` and fix only what is still true.
Check: none — an issue predating a landing; re-reading is judgment

## 2026-11-27 · card-answer-lands · 6→7
Reviewer found nothing against the contract (4 proofs re-run, typecheck and lint green). It noted `CLAUDE.md` changed outside the «In» list (one «Untested» line for W339): added to «In». It did not drive the app, so W337's layout rests on the builder's drive. Before it, the cold spec review caught W340 contradicting W76's «Enviado» on press (amended), the row and strip cards able to send twice during the wait (main now refuses a second answer while one lands), and no rule for a window too short for both (the strip keeps 64 px).
Check: src/main/status-answers.test.ts «an answered card takes no second answer»

## 2026-11-27 · card-answer-lands · real app
- The first drive seeded the tmux session with `new-session -x 120 -y 40`, which pins the window size: tmux read 120x40 whatever the client asked, so the row floor could not be seen. Atril creates sessions with no size; a seed copies the app's own `new-session` arguments.
- A fresh worktree's dev Atril could not open its terminal («No he podido abrir la terminal»): `pnpm install` leaves node-pty unbuilt for Electron (`allowBuilds: node-pty: false`). `pnpm run rebuild` (electron-rebuild) fixes it. Before reading a tmux size off a drive, check `tmux list-clients` shows the read-only client.
- The unit proofs were green while a 3 KB command pushed «Permitir» and the «did not arrive» problem under the strip's fold: only the real window showed it. The question text now scrolls in its own 8-line box and a new problem scrolls into view (W337, W340 grew those clauses).
Check: src/renderer/quickreplies.test.ts «a tall card scrolls inside itself and the terminal keeps its height»

## 2026-11-27 · ignored-files-not-dirty · 6→7
The work-reviewer was told `main...HEAD` and local `main` was behind origin, so it saw already-merged work as part of the diff. Give the reviewer `origin/main...HEAD` after a `git fetch`; the reviewer found nothing against the contract.
Check: none — reviewer was handed a wrong diff range; agent habit

## 2026-11-27 · push-guard-heredoc · 6→7
Reviewer finding: the quote pass paired an unquoted escaped apostrophe (`echo don\'t; git push; echo 'x'`) with a later `'` and emptied the real `git push` between them, against the Constraint «failing towards asking»; no W422 case had a stray quote. Fixed: a `\x` outside quotes is skipped, so an escaped quote opens nothing; new W422 row seen red before the fix. A text-stripping guard needs a case where the thing it strips is mis-paired, not only where it is well-formed.
Check: src/main/agent.test.ts «the hook still asks for a real push around heredocs and quotes»

## 2026-11-27 · answered-means-working · 6→7
Reviewer found nothing against the contract (5 proofs re-run, typecheck and lint green). Finding 1: W460–W464 and W75's amendment live only in `proposal.md` until landing: not a defect, `land.py` moves them in phase 8 (done there, not before). Finding 2: box 2's drive left no trace in the diff (`bocetos/` is local-only): the drive is recorded in the PR description, and here: a hand-written needs-you permission wait in a dev Atril on a private tmux socket, «Permitir» clicked, the row read «trabajando» with no card and no «Qué me toca» chip while the state file still said needs-you.
Check: src/main/status-answers.test.ts «an answer that did not land keeps the wait» · src/main/status-answers.test.ts «a deny, an early question and a go-on keep the wait»

## 2026-11-27 · answered-means-working · 6
- Before the cold spec review the builder's own mutation runs forced W462 and W463 red (mark always, mark on failure): guardrail tests that pass today need a mutation, not only a green run. The cold spec review caught that Deny would stick on `working`: an Escape-deny interrupts the turn and no Stop follows. Before marking a state as «the agent is busy», ask which hook ends it.
- The first version marked the wait even when the hook had already moved on; the older W339 test reuses `at: 1` for every wait and went red. A memory keyed by a value tests reuse must be written only while the file still shows that wait.
- Driving the real app: a hand-seeded work needs its tmux session named `atril-<id>` (`sessionName`) and its record's `session` the same, or the row reads «parado»; the welcome tour's scrim blocks clicks until «Saltar». A fresh worktree needs `pnpm install` before the pre-commit typecheck can run.
Check: src/main/status-answers.test.ts «a deny, an early question and a go-on keep the wait» · src/main/status-answers.test.ts «a newer wait after an answer reads needs-you again»

## 2026-11-27 · add-repo-by-path · 6→7
Reviewer found nothing against the contract (W440–W447, the new «answer for text edited after it was sent is dropped» case and the edited `settings.test.ts` re-run, 30/30). It did not re-run the real-app drive; the builder's mutation checks (each of the ten clauses watched red) are the proof that the tests can fail.
Check: none — reviewer report; nothing found against the contract

## 2026-11-27 · add-repo-by-path · real app
- jsdom passed while the real window was ambiguous: with the id prompt open, a path field named only by `aria-label` sat right under the id field and read as part of that prompt. Found by looking at the screenshot, not by a test. Fixed with a visible label in the id prompt's own style. A new control that can land beside another prompt gets a visible label.
- Adding one `<input>` to the Repos card broke `settings.test.ts` («no inputs left but the board search»), a test of another card that counts every input on the screen. After adding a control to a screen, run the full suite, not just the card's file.
Check: none — jsdom cannot see label ambiguity; only a screenshot shows it

## 2026-11-27 · add-repo-by-path · 6
- A fresh worktree had no `node_modules`: my first vitest runs silently used the stable Atril copy's, and `typecheck` and `lint` could not resolve `node` types. `pnpm install --frozen-lockfile --offline --ignore-scripts` fixed it in seconds. Check `ls node_modules` before the first gate in a new worktree.
- `sd` with a multi-line pattern exits 0 and changes nothing. Four edits looked applied and were not (the state declarations, the id-prompt test selector, a mutation); only a failing typecheck and a failing test showed it. After every `sd`, `rg` for the new text, or use `Edit`.
- `src/main/activity.test.ts` «a burst of activity writes refreshes once» failed once in a full run (0 refreshes within `pause(900)`) at machine load 7–8, and passed 5/5 alone and in the next full run. A timing assertion under contention; not patched, same family as the entries of 2026-11-10.
Check: none — worktree setup, sd misuse and a load-dependent flaky test; process notes

## 2026-11-27 · add-repo-by-path · 8
`spec-drift --anchors` called all eight new citations broken: I copied the quoted `Proof: file "name"` shape from `crash-reports`, and a quoted name only resolves against a test written with double quotes (`it("…")`); this repo's tests use single quotes. The citations everywhere else are unquoted and resolve for either style. Cite a test name unquoted, and run `--anchors` before staging the landing, not after.
Check: src/main/rules.test.ts «every proof names a test that exists» · src/main/rules.test.ts «no test name escapes an apostrophe»

## 2026-11-27 · add-repo-by-path · 6
`src/renderer/focus.test.ts` «focus keeps only the chosen workspace» failed once in the full run after merging `origin/main` (`findByRole('heading', { name: 'WEB-1' })` not found), as it had once on another branch. Measured rather than assumed: alone it takes ~180 ms (3/3 and 5/5 green); in the failed run its file took 1578 ms at load ~7.8, so the 1 s `findBy` default ran out; the next full run was green (144 files, 686 tests). The test never opens Ajustes, so the Repos card is not involved. Not patched here: a change of its own would raise that wait or stop the suite from running at that load.
Check: none — a load-dependent flaky test, measured and left as is

## 2026-11-27 · add-repo-by-path · 8
Merging `origin/main` kept both sides of «Last landed» in `CLAUDE.md` and took it to 7152 bytes; `harness.test.ts` caps the file at 7000. The cap only bites at a merge, because each branch alone is under it. «Last landed» keeps three entries: when a merge adds one, drop the oldest in the same merge (here `finished-means-finished`, still in `git log` and its spec).
Check: src/main/harness.test.ts «CLAUDE.md stays a short brief that points at the hooks»

## 2026-11-27 · carry-ignored-config · 6→7
Reviewer found nothing against the contract (9 proofs re-run, typecheck and lint green). It noted W480's text checked the count before the non-array case while the code does the reverse (no input reaches both, text aligned to the code) and `styles.css` missing from «In» (added). Before it, the cold spec review caught that `exists` and `not-ignored` had no precedence for a file tracked on the branch, that `mkdir` ran before the destination check (a symlinked folder tracked on the branch would have created folders outside the worktree) and that a throw other than the copy's would have rejected `openWorktree` with the worktree left behind. A guard that writes must check every path it will write through, not only the one it reads from.
Check: src/main/workspaces.test.ts «a listed file is carried only when it is a regular ignored file inside the repo»

## 2026-11-27 · carry-ignored-config · real app
- jsdom passed while the real window showed the panel's checkbox rows with the separator lines of `.repo-rows li` (a nested `li` inherits its parent list's row style) and an «Add a file» field labelled only by `aria-label`, directly above the «Path of a git repo» field. Fixed with a visible label and a scoped row rule. Second time this week a field sitting beside another prompt needed a visible label: give every new text field one from the start.
- Opening a work through `window.atril.workspaces.open` from a drive does not refresh the sidebar; reload the page before looking for the new work.
Check: none — a visible label beside another prompt is layout, and jsdom renders no layout

## 2026-11-29 · evals-start-flow · 1
- Issue #3's cause was one missing flag: Libretto is not an installed plugin, Atril passes `--plugin-dir resources/libretto` per session, and `evals/run.mjs` did not. `claude plugin details libretto` answered it with no quota. Rule: anything that spawns `claude` to use Libretto copies the plugin flag from `agentArgv`, and its first check is that the command resolves, never that the model behaved.
Check: evals/run.test.ts «loads the bundled Libretto plugin so the command resolves headless»

## 2026-12-08 · merged-moves-to-finished · 2
W309's proof («a merged work reads Merged with no agent card») asserted `not.toContain('te necesita')` on a row whose work had no activity seeded, so it passed whatever the code did and the subtitle bug (#20) lived under a green test. A «nothing shows» assertion needs a control row in the same test that does show it (here an unmerged row with no card), so the absence is the change's doing.
Check: src/renderer/radar.test.ts «a merged work reads Merged with no agent card»

## 2026-12-08 · merged-moves-to-finished · 6
- Under machine load 15–28 (25 other sessions) the full suite failed a different timing test on each run: `status.test.ts` «a card answer counts only once the agent leaves the prompt» (tmux, 5.5 s), `focus.test.ts` «jump to the waiting agent and back» and `boxes.test.ts` (the 1 s `findBy` default); `origin/main` clean failed `watch.test.ts` the same way. Each passed alone 3/3 and `pnpm -s vitest run --maxWorkers=4` was green (145 files, 711 tests). Measure on a clean `origin/main` worktree before calling a failure load, and run the gate with fewer workers when the machine is busy.
- A fresh worktree installed with `--ignore-scripts` still had the Electron binary in `node_modules/electron/dist`, so `pnpm -s dev` launched without `pnpm run rebuild`; no terminal was opened, so node-pty was not needed.
Check: none — machine-load flakiness and worktree setup note, not a code mistake

## 2026-12-08 · merged-moves-to-finished · real app
A temp `ATRIL_HOME` seeded by hand is enough to drive the sidebar: `workspaces.json` with `merged: true` records, `state/atril-<id>.json` (`needs-you`) and `activity/atril-<id>.jsonl` («Claude te necesita»), `ui.json` with `tutorialSeen: true`; no tmux session needed (live rows read «stopped»). Seen: Work in progress 2, Finished 3 with the merged rows, «Merged», no subtitle, click opens the work.
Check: none — how to seed a drive of the real app, a technique

## 2026-12-08 · merged-moves-to-finished · 6→7
Reviewer found nothing against the contract (W309, W560–W564, W96, W173 proofs re-run green, typecheck and lint exit 0). It did not run the full suite or drive the real app: those rest on the builder's runs (711 tests green at `--maxWorkers=4`; the window drive recorded above). Before it, the cold spec review caught W173 contradicting W96's order, W561/W96 joining promises on one proof, the missing «every work merged» clause, W136's sentence on a row already in Finished, and W309 naming a single hook text.
Check: none — reviewer verdict; spec-wording fixes only

## 2026-12-08 · tour-skips-missing · 6→7
work-reviewer: W23 (amended) and W540–W542 are not in workspaces/spec.md yet, so spec and code disagree. Not fixed here: the delta lands in phase 8 by `scripts/land.py`; that is where the spec moves.
Check: none — spec lands in phase 8 by land.py; a process note

## 2026-12-08 · tour-skips-missing · 6→7
work-reviewer: the 300 ms arrival pass ran on every optional step, including Work ones already scanned at «Show me», against W540's «not re-checked». Fixed: the pass applies only off the Work screen (the approach and `startAt` note updated). No test: the case needs an element that vanishes between «Show me» and arrival, which `mockApi` cannot do; the ceiling is named in the report.
Check: none — case needs an element vanishing mid-tour; ceiling named, untestable in mockApi

## 2026-12-08 · tour-skips-missing · 6→7
work-reviewer noted local `main` is behind `origin/main`, so `git diff main...` shows older commits. Lesson: diff against `origin/main` when briefing a reviewer, and fetch before opening the PR.
Check: none — briefing habit: diff against origin/main

## 2026-12-08 · responsive-work-layout · 6→7
Reviewer found nothing against the contract (7 proofs re-run, typecheck and lint green; the real box sizes rest on the drive, which it did not start). It noted the Approach said `onBig` closes the drawer while the code uses an effect on `big` (same outcome, covers the menu path too): text aligned to the code.
Check: none — reviewer verdict; spec text aligned to code

## 2026-12-08 · responsive-work-layout · real app
jsdom passed while the real window showed the header tools (Uno/Todos, focus, «Libretto») floating over the open drawer's tab row: my fix for «the drawer covers the button that closes it» was `z-index` on `.wtools`, and only the drive's photo showed the overlap. Fixed at the cause: the button is a tab on the top edge of `.body` and the drawer starts 22 px below it. A `z-index` lift that makes a control float over another panel is the smell; give the control its own place. Rule that held: look at the photo at the widths, not only at the numbers (every number passed).
Check: none — overlap visible only in the real window photo; design judgment

## 2026-12-08 · responsive-work-layout · 6
`origin/main` landed `tour-skips-missing` (W540–W542) on `Tour.tsx` and `tutorial.test.ts` while this branched work was being built; the conflict was one hunk, but my new tour test counted «Paso n de 25» and failed once main's counter began to count only the shown steps. A test that walks a tour by the counter breaks whenever what is shown changes: walk by the step's title. Fetch and look at `HEAD..origin/main` before the review, not after.
Check: none — habit of walking tour tests by title; fetch before review

## 2026-12-08 · responsive-work-layout · 6
`sd` took a find string starting with `- ` as an option and refused (the `&&` chain stopped, so nothing half-applied): give it `--` before a pattern that begins with a dash.
Check: none — sd CLI option quirk, tool habit

## 2026-12-08 · finished-means-done · 4→5
spec-reviewer: W580 ran W219's question test on the stored text, which the hook clips to 200 characters ending in «…», so a long final question reads as not one (settled as a named ceiling); `openBoxes` returns nothing for a folder that is gone, so a deleted work would read done (fixed with an existsSync guard and a W581 case, seen red without it); launch notices were already ruled out by the poll's first pass.
Check: src/main/status-lifecycle.test.ts «an old turn end with a box or a question keeps needing you»

## 2026-12-08 · finished-means-done · 6
Comparing a flaky test against `main` used the local `main`, 30 commits behind `origin/main`, and "proved" the flake was new. Against `origin/main` it fails 3 runs in 6 too (`a card answer counts only once the agent leaves the prompt`, beside pause.test.ts): pre-existing. Lesson: base comparisons on the branch's real base (`git merge-base --is-ancestor`), never on a local branch name.
Check: none — comparing against local main instead of origin/main; habit

## 2026-12-08 · finished-means-done · 6→7
Reviewer found nothing against the contract (W580–W582 re-run, status+pause 44/44, typecheck, lint). Noted the fixture helpers now write `blocks: 0` like the current hook; no assertion weakened.
Check: none — reviewer verdict, nothing found

## 2026-12-08 · idle-no-activity-line · 4→5
spec-reviewer: W203's proof (`status.test.ts`) fired the idle message and waited for an activity line, so W620 would have timed it out; it was not named in the contract. Fixed: it waits for the state file, scope «In» names it. W620's proof was a `summarise` call that cannot show the hook appends nothing: added a hook-level case firing both spellings. Lesson: a criterion that removes an output needs a grep for the tests that wait for that output.
Check: src/main/status-answers.test.ts «claude's english wait messages never reach the person»

## 2026-12-08 · idle-no-activity-line · 6→7
Reviewer found nothing against the contract (the three W620–W622 proofs and W203's case re-run, typecheck and lint). The worktree had no `node_modules`, so typecheck and lint first failed on missing `@types/node`: `pnpm install --frozen-lockfile` before the first gate in a fresh worktree.
Check: scripts/cdp-record.test.ts «launch refuses a worktree whose Electron is not installed»

## 2026-12-08 · idle-no-activity-line · real app
Driven with a temp `ATRIL_HOME`, a fake `claude` behind `SHELL` and a work opened through `window.atril.workspaces.open`: a finished work whose feed ended with «Claude te necesita» shows «Claude dice: listo, PR abierta» as its subtitle. The first-run tutorial covers the window in the photo; it does not hide the row.
Check: none — real-app drive record

## 2026-12-08 · idle-keeps-working · 6→7
Reviewer found nothing against the contract (the W195/W197 and W600/W601 tests re-run, green); it noted W195 and W197 are amended only in the change document until landing. Before the review the cold spec review caught W197 contradicting W600 and `done` having no owner, and Pau's correction before the build turned «any working state stays» into «only a shell wait stays»: after an Esc no hook fires, so the idle reminder is the only signal that an interrupted agent waits. A «never turns X into Y» promise names which states are spared, and asks which hook would end each one (W463 again).
Check: src/main/agent-hook-waits.test.ts «the idle reminder keeps only a shell wait working»

## 2026-12-08 · idle-keeps-working · 6
The first full gate in a fresh worktree failed one suite and still printed 706 green: `overview.test.ts` imports Electron, whose binary was half-installed (a «File exists» race between workers), and the exit code was 1. Read `pnpm test`'s own exit code, not the pass count; `node node_modules/electron/install.js` fixes it.
Check: none — read pnpm test exit code, not pass count; an operator habit

## 2026-12-08 · card-free-answer · 6→7
work-reviewer: W648 («a failure after any key leaves the question next») was violated on the call's last question: `progress` moved before the submit Enter, so a failing Enter returned an error with the question already advanced and the retry was refused as stale. The test cited for W648 covered only the landing timeout and a failed text send. Fixed: the submit Enter goes before `progress.set`; a case that fails only the second Enter of the last question was written first and seen red («Esa opción ya no existe.»). Rule: a «leaves X as it was on failure» clause needs a failing step at every key of the sequence, not at the first and the last-but-one.
Check: src/main/status-free-text.test.ts «a failed free-text answer keeps its question next»

## 2026-12-08 · card-free-answer · 6→7
work-reviewer also wondered whether the Enter-alone retry's own failure path leaves `typed` and `progress` as they were; it gave no evidence of a bug and none was found (`!ok` returns before either moves). No change.
Check: none — reviewer wondered, no bug found

## 2026-12-08 · card-free-answer · 6
The contract said `sendText` drops control bytes; only its read-only fallback does, the normal `-l` send passes a raw `\x03`. The builder caught it by testing a hostile line. `CONTROL` is now exported from `tmux.ts` and main drops them for a free-text answer. The same hole is open for a Mac reply (`replyToAgent`, N3) and was left alone: a change of its own. Rule: before a criterion leans on «X already does Y», read X (add-flow-documents, again).
Check: src/main/status-free-text.test.ts «a free-text answer goes to the last entry of the selector»

## 2026-12-08 · card-free-answer · 6
The first cut put the card's digit guard (a digit typed in the field pressed an option) in a box after the field, which would have left a mergeable-looking box with a bug in it. Merged the two boxes before building. Rule: a guard that exists only because a new control exists is part of that control's box.
Check: none — spec-writing rule: guard belongs to its control's box

## 2026-12-08 · card-free-answer · 6
`capture-pane -p` breaks a long line at the pane's width, even mid-word, so «the text is on screen» compared with whitespace collapsed to one space would miss a wrapped line; the comparison removes all whitespace on both sides. Rule: when text is read back off a terminal, compare without whitespace.
Check: none — technique note on comparing terminal text without whitespace

## 2026-12-08 · card-free-answer · 6
`spec-drift --trace` marks a criterion `joined` unless the word «ceiling» appears in it: «One test holds a case per clause.» alone did not clear it. Write «Ceiling: one test holds a case per clause.» when one test really does hold several clauses.
Check: none — spec-drift wording tip; the tool itself flags joined criteria

## 2026-12-09 · doc-edit-conflict · 4→5
spec-reviewer: the window's side of a deleted file was unanswered (the tab vanished with the reload and took the person's text), the Problem's detail and a failed clipboard write had no rule. Settled with W674 and two decision-log lines before the review closed. Lesson: when main treats "gone" like "changed", check what the window does with a list entry that disappears.
Check: src/renderer/flow/documents.test.ts «a file deleted on disk keeps the text»

## 2026-12-09 · doc-edit-conflict · 6→7
work-reviewer: two promised clauses had no assertion (no «Ver detalle», «Copiado» resetting) and a reload with no documents at all hid the draft. Fixed: assertions added, W674 widened and the editor stays while a draft is open.
Check: src/renderer/flow/documents.test.ts «copy my text keeps the conflict open»

## 2026-12-09 · plain-errors-rest · 2
The first contract put every new criterion in `workspaces` «the way W150 spans services», but W150's code lives in workspaces and these lived in inbox, skills and settings, which workspaces' `Governs:` excludes. The cold spec-reviewer caught it. Rule: a criterion goes in the capability whose `Governs:` holds the file it changes, whatever its id letter.
Check: none — spec placement by Governs:, caught by the cold spec review

## 2026-12-09 · plain-errors-rest · 6
The doctor's new `Problem` shipped without a `cant` because its criterion named none; the work-reviewer caught it. Rule: an error criterion names all three parts (what, what it stops, the button) or says why one is left out.
Check: none — needs one Problem type with a required cant (deferred); bare shapes are ratcheted

## 2026-12-09 · stopped-looks-stopped · 4→5
spec-reviewer: the close label (`alive`, W136) and the «stopped» look (`stateOf`, W700) use two different tests, and a merged work whose session died reads `done`, so it would have kept the blue subagent count. Both settled in the log (`isStopped` covers merged with no session). Also found: `lessons.md` on `origin/main` carried unresolved merge markers from an earlier landing; removed here keeping both sides. Rule: when a change makes a state look different, list every place the state is computed and every state that hides it (`merged` → `done`).
Check: none — spec review list of every place a state is computed

## 2026-12-09 · stopped-looks-stopped · 6
Many renderer tests seed `alive: false` (jsdom cannot mount xterm) and no state file, so `stateOf` reads them as «parado». Any change that renders a stopped work differently breaks them silently: three did (`subagents.test.ts`, `activity.test.ts`, `settings/language.test.ts`), found only by the full suite. They now seed `states: working`. Before changing what «stopped» looks like, `rg "workspace\('.*', false\)"` and check which of those tests mean a live work.
Check: none — renderer tests seeded alive:false; habit before changing stopped look

## 2026-12-09 · stopped-looks-stopped · 6→7
Reviewer found nothing against the contract (11 files, 36 tests re-run, typecheck and lint). It noted no test covers a row with `alive: true` (xterm in jsdom), so the live «Cerrar trabajo…» rests on the closework cases and the photo shows only stopped works.
Check: none — reviewer verdict, nothing found

## 2026-12-09 · stopped-looks-stopped · real app
Driven with a hand-seeded `ATRIL_HOME` (two records, activity lines, a `subagents/atril-<id>.json` with two unended entries): row, «Todos» card and panel read «2 subagentes cortados», «Lo último: …», «✕ … cortado», and the close sits inside the card as «Cerrar trabajo». Photos stayed outside the repo: `bocetos/` lives in the main checkout, which this builder must not touch.
Check: none — real-app drive record

## 2026-12-09 · copy-polish · 6→7
spec-reviewer: W723/W724 cited tests that do not exist, W721 had a clause no test could fail, and F39 and I29 quoted the texts this change moves. Fixed in the document: Proof names, F39 and I29 amended, the `t()` rule moved out of the criterion. Work-reviewer found only a stale generated README (regenerated by `libretto wiki`). Lesson: grep the specs for every text a copy change moves, and run land.py only after the work review.
Check: none — spec text and generated README hygiene, process

## 2026-12-09 · palette-actions · 6
`src/preload/i18n.test.ts` only counts a catalog text as used when it sits literally in a `t('…')` call, so a key held in a table and translated later reads as unused. Labels that must be said in both languages are stored as `(t) => t('…')` functions and called with the window's translator and with a both-languages one. Rule: for dual-language search, store the label as a function of the translator, not as a key string.
Check: none — dual-language label storage convention; i18n test only counts literal t() calls

## 2026-12-09 · nextup-one-line · 4→5
spec-reviewer: W766 («Lanza» shows the Libretto command alone) contradicted W137's «and the command «Empezar» shows carries `--effort`», which the proposal had not amended though it amended W175 for the same reason; W763 restated N1's «no open workspace» in other words (N1 amended instead); the strip's count and the sidebar's I17 count can differ and nobody said so. Rule: before removing what a screen shows, `rg` the specs for every criterion that promises that screen's text, not only the one you were thinking of.
Check: none — spec review: rg specs for every text a change moves

## 2026-12-09 · nextup-one-line · 6
- `a11y.test.ts` asserted two tags per Tareas row (type and status), not a cited proof of any criterion; W765 removed the status tag on purpose and only the full suite showed it. Relaxed to «the type tag, every tag has text» and logged. Run the full suite after changing what a row draws.
- The strip's chip carried `nx task`, and `.task` is the Tareas row's grid rule: the chip picked up row padding and `getByText('.task')`-style queries found the chip first. Seen only in the real window. A new class name on a control gets an `rg` over `styles.css` for that bare name first.
- Seeding a live needs-you agent for a drive: `ATRIL_TMUX_SOCKET` is a socket NAME for `tmux -L`, not a path (`-S`); with a path the sessions are invisible and every row reads «parado». Even on the right socket the seeded rows stayed «parado», so the strip's agent chips were seen in jsdom only.
Check: none — three drive/suite notes; a11y test relaxed on purpose

## 2026-12-09 · nextup-one-line · 6→7
Reviewer found nothing against the contract (13 proofs re-run, 108 tests in 8 files, typecheck and lint green). Open question, not fixed: `linkedWork` also matches a review session's branch, so reviewing someone's MR on a branch named after one of your task keys would show «Ir al trabajo» for that review and drop the task from the strip. I9 as written allows it; a change of its own if it bites.
Check: none — open question left for a later change

## 2026-12-09 · spec-check-button · 4→5
spec-reviewer: W950 said «queued/inFlight» where the log said «queued», `none` vs `NOT EARS` findings had no precedence, `capability` of a change file was undefined, the script's own 70-char cut collided with a 160 cut, `{n}` counted nothing in particular, and four criteria were joined. All settled in the document before code. Rule: when a criterion parses another tool's text, run that tool first and write what it really prints (it cut `NOT EARS` at 70 and adds «…»).
Check: none — spec-review wording fixes; run the tool before writing its output

## 2026-12-09 · spec-check-button · 6
Tests and code were written in one pass, so «red first» was not observed; mutations were seen red instead (reveal's link check, the timeout precedence). The W962 proof cannot go red without the screen's own `state = null` reset, so `key={repoId}` is belt only. work-reviewer: the install button swallowed `installTool`'s `{ error }`; fixed and proved.
Check: none — red-first not observed; mutations seen red instead

## 2026-12-09 · compact-needs-you · 4→5
spec-reviewer: W309's «no agent card» became always true once no row had a card, so its proof would have asserted nothing; three Outcomes paragraphs of older changes still describe the row's card (left as dated history, logged). Also the border's other sides, the underline and the tour's exact text were only implied. Rule: when a change removes a thing from a screen, every criterion that says «no X there» needs the new thing named, or it proves nothing.
Check: none — spec-review finding; spec wording

## 2026-12-09 · compact-needs-you · 6
Building order slipped: tests and code were written while the cold spec-reviewer was still running; its findings were all contract wording and were folded in before the work review. Rule: wait for the spec-reviewer's report before code, even when the change looks small.
Check: none — process: wait for spec-reviewer before code

## 2026-12-09 · compact-needs-you · real app
Seeding live needs-you rows for a drive works when the records' `paneId` is the real pane of a `tmux -L <name> new-session -d … "sleep 3600"` and `ATRIL_TMUX_SOCKET=<name>`: `agentState` reads `stopped` unless `paneListedDead` finds that exact pane (nextup-one-line's «stayed parado»). The terminal view itself still fails to attach to such a pane («No he podido abrir la terminal»), which does not matter for the sidebar or the strip.
Check: none — seeding technique for a real-app drive

## 2026-12-09 · compact-needs-you · 6→7
Reviewer found nothing against the contract (6 proofs re-run, 294 window tests, typecheck and lint green). Box 3's photo had been taken before the review (two needs-you rows 103 px, the same as a working row with its activity line; a click on «Responder ›» showed the full card in the strip) but lived outside the repo, so the reviewer could not see it: a drive that leaves no trace in the diff goes in the PR body and here.
Check: none — photos must be in PR body; reviewer verdict

## 2026-12-09 · one-screen-header · 4→5
spec-reviewer: W782 forbade `max-width` on `.ajustes` while the 1100 px media rule kept `max-width: 1240px` and the Constraints said «both rules stay»; «outside `.mr-screen.open`» had two readings; the photo box named no measurement. Fixed in the document (media rule loses 1240, `.mr-screen.open` exempt whole, `h1` left/top and content width read on all seven screens). Also: the red test and the first code were written while the reviewer ran; nothing had to be undone, but under the autonomy rule the review still comes back before code is called done. Rule: a criterion that forbids a property on a selector gets an `rg` for that selector inside every `@media` block before it is written.
Check: src/renderer/screens.test.ts «every screen shares one width and left edge»

## 2026-12-09 · one-screen-header · real app
Seven screens driven over CDP at 1440×882 with a temp `ATRIL_HOME` (`ui.json` with `tutorialSeen`): the `h1` sat at x 110, y 82 and the content at 1028 px on every one. Reading `getBoundingClientRect()` per screen in one script settled «does it jump» in numbers the photos alone could not.
Check: none — a real-app drive observation, not a rule

## 2026-12-09 · one-screen-header · 6→7
Reviewer found nothing against the contract (4 proofs and 64 tests in 7 files re-run, typecheck and lint). It asked whether W782's CSS check, matching only the exact selectors `.skills`, `.ajustes`…, would miss a compound `.tasks-screen.skills { max-width }`. It would have: the check now matches any compound selector naming a screen (`.mr-screen.open` exempt) and was seen red with such a rule planted. A «no rule sets X» test matches compounds, not only the bare class.
Check: src/renderer/screens.test.ts «every screen shares one width and left edge»

## 2026-12-09 · rows-and-welcome · 4→5
spec-reviewer: the sidebar's «Jira: sin conectar», the text the change keeps as the only one, had no criterion (I12 promises counts, not that text) — W824 added; the tour's «Casillas» step still said «pulsa una casilla cerrada» after the boxes folded; `fx-fold` was already the pending row's class; two Outcome lines (settings, workspaces) promised the chip and land.py only replaces criteria. Rule: when a change keeps one of two copies, prove the survivor; when it hides elements, `rg` the tour texts that tell the person to press them.
Check: src/renderer/sidebar.test.ts «with Jira not connected the sidebar says it once»

## 2026-12-09 · rows-and-welcome · 6
Vite inlines `build/icon.svg?url` as a `data:` URL (under 4 KB), so a test matching `icon.svg` in `src` fails; compare against the same `?url` import. Two English keys already existed with another Spanish case («Libretto panel», «Libretto flow»): `@@shortcut`/`@@chain` tell them apart, and only `tsc` caught the duplicate (TS1117). A tour step that crosses screens leaves no dialog for up to 300 ms (W540): walk it with `waitFor`, never a bare `tip()`.
Check: .githooks/pre-commit «pnpm -s typecheck»

## 2026-12-09 · rows-and-welcome · 6→7
Reviewer found nothing against the contract (9 proofs re-run, typecheck and lint). Full suite 787/788: `tmux.test.ts` «an agent that exits at once still leaves its session» failed under load and passed alone (7/7). The dev snapshot with a fresh `ATRIL_HOME` showed one «Jira: sin conectar» and no top chip; the welcome, the fold and the shortcuts line were seen in jsdom only (the snapshot opens neither the tour nor a work).
Check: none — test-run report, one flaky test noted

## 2026-12-09 · stop-approval-card · 4→5
spec-reviewer: W874 kept the stop agents out of W760's chips but W760 was not amended, so the landed spec would promise both; «clicking it opens» had two readings (the workspace or the modal); two criteria rested several clauses on one proof with no ceiling. Fixed: W760 amended, «open» = what N2 does, ceilings named. Rule: when a new criterion carves items out of an older one's list, amend the older one in the same change.
Check: none — spec-document amendment rule, judged by the reviewer

## 2026-12-09 · stop-approval-card · 6
A modal mounted inside the card's `role=group` would have its keys bubble to the card's number-key handler (React events bubble through the tree, portals included), and a textarea is not an `HTMLInputElement`: typing «2» in the editor would have answered the stop. The modals are siblings of the card, not children. Rule: never mount a text-taking modal under an element that listens for digit keys.
Check: src/renderer/components/agentcard.test.tsx «the approval modal answers the stop or opens the editor»

## 2026-12-09 · stop-approval-card · 6→7
work-reviewer: the W872 proof cited «the proposal's sections» while the test said «the proposal sections», so running it by name ran nothing; and a change in the old layout (no `proposal.md`) would read «no documents». Fixed both. Rule: copy the `it(...)` title into `Proof:` from the test file, never retype it.
Check: src/main/rules.test.ts «every proof names a test that exists»

## 2026-12-09 · assumed-counter · 4→5
spec-reviewer: W851 made the section absent with nothing left while W853 showed «Enviado al agente» in it after the last correction; the note had no end; a stopped work and a failed `ui.set` had no rule; F30's proof could not fail on the exception it was amended for. Settled in the log and the criteria before tests. Rule: a confirmation shown inside a list says what happens when it confirms the list's last item.
Check: none — spec ambiguity settled in the document

## 2026-12-09 · assumed-counter · 6
`Assumed.tsx` next to `assumed.ts` imported as `./Assumed` resolved to the `.ts` on macOS's case-insensitive disk: React got `undefined` («Element type is invalid»). Never name a component file the same as a module beside it, differing only by case.
Check: src/main/rules.test.ts «the ratchets hold»

## 2026-12-09 · assumed-counter · 6→7
work-reviewer: two clearing triggers of «Enviado al agente» (a «Vale», another work) and the in-flight disable had no assertion; a ``` inside a ~~~ fence closed it. Fixed with cases written first and a fence that only its own marker closes. In a detached section `within(sec)` still finds the stale node: assert absence on `screen`.
Check: src/renderer/flow/assumed.test.ts «a failed correction keeps its text and the note leaves with the work»

## 2026-12-09 · assumed-counter · real app
Driven over CDP with a hand-seeded `ATRIL_HOME` (one record on a scratch git repo with a `proposal.md` of four `- Q:` lines, three assumed): «3 decisiones asumidas», one wrapped row, two cut with «…». The seeded work reads stopped, so «Corregir» shows disabled, as W853 says. Full suite once failed `activity.test.ts` «a burst of activity writes refreshes once» under load; three runs alone passed.
Check: none — a real-app drive observation, not a rule

## 2026-12-09 · while-away · 4→5
spec-reviewer: the summary's `since` was milliseconds and the feed's `ago` takes seconds (every card would have read «desde ahora»); «answered» could mean the next line or any later one; the quit stamp had no proof; «1 pregunta, {m} respondidas» had no singular for m. Rule: when a new value feeds an existing helper, write its unit in the criterion.
Check: none — spec unit ambiguity settled in the document

## 2026-12-09 · while-away · 6→7
work-reviewer: `visit` read and rewrote `seen.json` through one shared temp name with nothing serialising calls, so three quick switches lost a stamp or threw ENOENT on rename (seen red). Fixed with a promise chain. Rule: a read-modify-write state file behind an IPC the window can fire in bursts needs one writer at a time.
Check: src/main/away.test.ts «switches that overlap keep every stamp»

## 2026-12-09 · context-meter · 4→5
spec-reviewer: W915 named «Descartar» while `Problem`'s close reads `t('Dismiss')`, «Cerrar aviso», and the already-written test expected the catalog's; the `reopen` refusal was said to show «as the row's other refusals», whose `fixLabel` has no `reopen` at all; W913 leaned on W660 without amending its list of calls; four names for one reader (`readContext`, `contextOf`, `cost.context`, `context(session)`). Fixed in the document, W660 and W661 amended. Rule: before a criterion names a button's text, `rg` the component's `t()` key; write the API names into the Approach before the tests, not after.
Check: none — spec naming ambiguity settled in the document

## 2026-12-09 · context-meter · 6→7
work-reviewer: three clauses had code and no assertion (the compact refusal beside the close refusal, «Compactar» before «Cerrar trabajo», main's text in the gone Problem). Assertions added; all green at once, the code already did it. Rule: an order («before X») or a coexistence («independent of Y») in a criterion needs its own `expect`.
Check: none — review gaps closed with assertions, one-off

## 2026-12-09 · context-meter · real app
Live rows are reachable after all: three works opened through `window.atril.workspaces.open` over CDP, with `SHELL` a fake shell whose `-ilc` prepends a folder holding a fake `claude` (`exec sleep 900`) and `ATRIL_TMUX_SOCKET` a socket name. Rows read «terminado»/«trabajando» from hand-written state files and «Compactar» typed `/compact` into the pane (seen with `tmux -L <name> capture-pane`). A `page.reload()` after writing the transcripts makes the window ask at once instead of waiting for the 30-s poll.
Check: none — a real-app drive recipe, not a rule

## 2026-12-09 · current-box-closes · 4→5
spec-reviewer: a criterion left the last-segment rule, the separator left behind, the shape of the new field, the order of spec files and how W974's «not read again» is observed unsaid; W970 joined three promises. Fixed in the document. Also: `land.py` treats any `(amended` on a criterion's first line as an amendment, so a criterion that merely mentions the word fails the landing with an assert; reword it.
Check: scripts/land.test.ts «a criterion that mentions the word is new, a marked one replaces»

## 2026-12-09 · current-box-closes · 6→7
Reviewer found nothing (8 cited proofs, 75 tests in 17 files). Drive: a temp git repo + hand-written repos.json/workspaces.json in ATRIL_HOME, Escape to close the first-run tour, then the work's row by its branch name; the work reads «parado» (no tmux), the panel still shows the boxes.
Check: none — clean review plus a drive recipe

## 2026-12-09 · agent-going-round · 4→5
spec-reviewer: three different «working» conditions for the line and the notice, an unsaid first-pass rule, and the pause mark writing no hook event so the feed would keep «Atascado». Also: Claude Code's current hooks fire `PostToolUseFailure`, not `PostToolUse`, for a failed Bash, so A3's «✗ … falló» and W292's `fail` had never fired on real failures. Rule: before leaning on a hook field, read the hooks reference for which event carries it.
Check: none — hooks-reference reading habit, a reviewer judgment

## 2026-12-09 · agent-going-round · 6→7
work-reviewer: the pause clause had no proof (fixed by watching `paused/`, test seen red without the watch), the header's other states were untested, and one failure reported through both events would count twice (fixed with `tool_use_id`). The branch had gone stale against origin/main (one conflict in `WorkspaceList.tsx`). Under load the full suite then caught two feed passes racing (the older finished last and re-emitted the gone line): `createActivity` now runs one pass at a time.
Check: src/main/status-lifecycle.test.ts «a pause drops the stuck line from the feed without a hook event»

## 2026-12-09 · agent-going-round · real app
The first photo showed the row's «Pausar» squeezed to «P…» while jsdom passed: a button beside an ellipsised text needs `flex-shrink: 0`. A hand-seeded `ATRIL_HOME` plus `tmux -L <name> new-session` per record (pane ids into `workspaces.json`) gave live «trabajando» rows; `timeout` is not installed, `perl -e 'alarm N; exec @ARGV'` bounds `pnpm -s dev`. Landing: `git rm -r` the change folder only after the commit that holds its last edit.
Check: src/renderer/stuck.test.ts «a stuck line speaks English and wears the needs-you colour»

## 2026-12-13 · land-fix-empty-panel · 6→7
Spec-reviewer: W1000 sat on flow-status with a W id (ids are global, said in the log), «no other line» left the subagent branches open (none exist with no work: `useSubagentView(null)` is null), and a prose mention with an existing id had no rule (the old assert refuses it; now tested). Work-reviewer found nothing; it noted the marker substitution lost `count=1` (restored). Rule: a script that parses a marker anchors it to its position, and its fixture holds both the marked and the merely-mentioning case.
Check: scripts/land.test.ts «a criterion that mentions the word is new, a marked one replaces»

## 2026-12-13 · copy-diagnostics · 4→5
spec-reviewer: the work line's name came from `record.session` while «alive» was checked by `sessionName(id)` (two truths); `tmux sessions: unavailable` had no input that triggers it because `panes()` never rejects; one proof carried W1024's many promises; the card's column was owned by two capabilities. Fixed in the document, S31 amended. Rule: when a report line has a name and a check, derive both from one value; before naming a failure case, read whether the source can reject.
Check: src/main/diagnostics.test.ts «a failing source reads unavailable and the rest stays»

## 2026-12-13 · copy-diagnostics · 6→7
work-reviewer: nothing against the contract (CLAUDE.md «Last landed» is the landing's). Gates green: typecheck, lint, 158 files and 831 tests, no flake.
Check: none — clean review, gates green

## 2026-12-13 · init-libretto · 4→5
spec-reviewer: W1060's unknown-id clause was proved by a main test that could not reach the id lookup (it lived in `index.ts`); the real-CLI case was skipped silently where the CLI is absent; a risk named `~/.local/bin` missing from a PATH that `loginPath` always appends; a foreign-layout repo always refused had no decision; a repo change during init had no rule. Fixed in the document: the id is resolved in `initLibretto`, a fake CLI proves every clause and the real one is an extra check, the foreign layout keeps the button and folds the CLI's words. Rule: a clause's proof must be able to reach the code that decides it; move the decision or the proof.
Check: src/main/libretto.test.ts «a failed libretto init says why and offers Terminal»

## 2026-12-13 · init-libretto · 6→7
work-reviewer: the stale-answer guard compared repo ids, so api → ops → api while init ran let the old answer through (seen red); now a press counter bumped on every repo change. Also a Problem already shown before a repo change had no assertion (added). Rule: a guard against stale async answers counts presses, not the identity of what is shown.
Check: src/renderer/libretto.test.ts «an Iniciar Libretto answer after a repo change is dropped»

## 2026-12-13 · init-libretto · real app
`libretto` is not bundled: the app reaches the person's own CLI through the login PATH. Driven over CDP with two temp repos (one bare, one with a `specs/` folder): the real `libretto init` ran in the first and left `?? .agents/`; the second showed the CLI's refusal folded under «Ver detalle».
Check: none — a real-app drive observation, not a rule

## 2026-12-13 · work-report · 4→5
spec-reviewer: W1042 put a button on the «Cambio» line that F32 and its `panel.test.ts` assertion («no buttons on that `.fmeta`») forbid; `{total}` could be read as `FlowBoxes.total` (changed lines, not boxes); «the paragraph that starts `**Out:**`» missed this repo's `**In:** … **Out:** …` lines; `--no-merges` alone kept the base branch's commits brought in by a merge. All settled before tests (F32 amended, `--first-parent`, a literal Markdown example in W1040). Rule: before adding a control to an existing line, `rg` the specs and tests for what that line promises not to hold.
Check: none — spec conflict settled in the document

## 2026-12-13 · work-report · 6→7
work-reviewer: three W1040 clauses (spec files in name order, a `#` line ends a criterion, a fenced `## ` cuts no section) had code and no assertion. Added a case; each seen red by removing its line of code. It also noted CLAUDE.md and the specs are reconciled only at landing (done there). A parser criterion with several boundary rules needs one input per rule, not only the happy fixture.
Check: src/main/flow/report.test.ts «the report holds what was done, its evidence and what was left out»

## 2026-12-13 · work-report · real app
Driven over CDP with a hand-seeded `ATRIL_HOME` (one stopped record on a scratch repo with a proposal, two commits): «Copiado» beside the button and `pbpaste` held the whole report. The palette run could not be driven: ⌘K is a native menu accelerator that CDP key presses never reach, so a palette proof stays in jsdom. Save and restore the person's clipboard around a drive that writes it.
Check: none — a real-app drive; the palette stays jsdom-only

## 2026-12-14 · reviewer-findings · 4→5
spec-reviewer found W1103 asking the parser to read an example the parser by contract ignores (fenced lines), «nothing found» meaning any unparsed section, the `##` spacing differing between the log and W1100, and instruction clauses no test could fail on. Settled: the test parses the fenced block's body, «nothing found» needs the `Nothing found.` line, the instruction is pinned as one verbatim sentence. Lesson: when a proof reads a document through the same parser, check the parser's own exclusions first.
Check: none — spec decisions settled in the document

## 2026-12-14 · reviewer-findings · 6
Mounting a second panel section with the same `key={workspaceId}` as its sibling made React keep the old AssumedDecisions across a work switch (assumed.test.ts went red). Fixed with a distinct key. Lesson: sibling sections keyed by the same id need their own prefix.
Check: none — sibling-key rule fixed by the then-red assumed test, no general check

## 2026-12-14 · lessons-view · 4→5
spec-reviewer: the retro would open from the default ref while the screen showed the checkout's file, and a dirty in-place copy refused it with a `worktree` fix W653 draws no button for; the clock behind `retro/<date>`, the section's place while the queue failed, whether the read triggers were exhaustive, a non-ISO date and the group's type were all left to the builder. Settled: Retro always opens its own worktree (`worktree: true`), local date, section always last, lessons read with every queue read. Rule: when a button starts a work, say which ref it reads and what an in-place repo does.
Check: none — spec decisions settled in the document

## 2026-12-14 · lessons-view · 6→7
work-reviewer: proofs covered less than their criteria (one of three positions; «go to it» checked only the screen, not the work; named colours passed the hex/rgb regex), CRLF bodies kept `\r`, and a Retro pressed before switching repo stayed busy and later jumped to the old repo's work. Fixed with assertions seen red by mutation, CRLF normalised, a repo-scoped counter. Rule: an async button on a screen with a repo picker needs a counter like the screen's own `latest`.
Check: src/renderer/libretto.test.ts «a retro answer for a repo left meanwhile is dropped»

## 2026-12-16 · red-green-seen · 4→5
spec-reviewer: a background Bash start (`Command running in background…`, no `is_error`) would have read as a passing run; `\bvitest\b` anywhere in a command made `git commit -m "vitest …"` a green run; `failed` as a substring turned `failed-login.test.ts` red in any failing run; «only appended bytes» named a step, not an effect. Rule: a rule that reads tool output must say what a background start, a quoted word and a file's own name do, and an «only reads X» promise names the change it cannot see (bytes rewritten in place).
Check: src/main/flow/redgreen.test.ts «a test run is a bash test command and its result»

## 2026-12-16 · red-green-seen · 6→7
work-reviewer: a rejected IPC left the poll's `busy` flag set forever, so the section went silent with no Problem (copied from `useBoxes`, which still has it); «Volver a intentar» was swallowed by the same flag while a poll ask hung; a linked folder inside `tool-results/` passed an `lstat` of the last segment only. All fixed and seen red. Rule: a busy guard is cleared on rejection too, and a button that promises «at once» bypasses the poll's guard and keeps only the newest answer.
Check: src/renderer/flow/newtests.test.ts «volver a intentar asks at once even while a poll ask is pending»

## 2026-12-16 · red-green-seen · real app
A hand-seeded work (in-place record on a scratch repo, a pane from `tmux -L <name>` running a fake `claude`, `transcripts/<session>` listing a fixture transcript) is enough for main to read real git and real transcript bytes over CDP: four rows, three dots and one without. The quota bar at the bottom shows the real account: the photo is clipped above it with `page.screenshot({ clip })`.
Check: none — a real-app drive recipe, not a rule

## 2026-12-16 · qa-status-flow · 4→5
spec-reviewer: the header criterion was written as a new W id while W112 still promised «{repo} · {agent}»; the early turn left its wait text, notice and Automático unsaid; a new `AgentState` named no side for the other readers (stopped, N1, Pausar, the card). Fixed in the document (W112 amended, W1161/W1162 widened). Rule: before adding a value to a closed union, list every reader that compares against a named member and say where the new one falls.
Check: src/renderer/workheader.test.ts «the work header names the repo and model, never claude»

## 2026-12-16 · qa-status-flow · 6
Main now writes `{ state: 'idle' }` when it starts an agent with no first message, and seven existing tests waited for «a state file exists» as the sign that the hook ran, or asserted no `state/` folder at all. They now wait for a state other than `idle`, or start with a first message. The person's «Sigue» goes through `answerAgent`, which refused anything but a `needs-you` file: reading a `done` file as a turn end in `hookState` alone would have shown a card whose button failed. Rule: when main re-reads a hook state, grep every function that checks `file.state` directly, not only the one that reports it.
Check: src/main/status-lifecycle.test.ts «an agent started with nothing to do waits at its prompt»

## 2026-12-16 · qa-status-flow · 6→7
work-reviewer: nothing against the contract (19 proofs re-run, typecheck and lint); the shared compact file sat at another path than the Scope said, fixed in the document. Full suite 169 files, 919 tests, no flake.
Check: none — clean review, nothing to catch

## 2026-12-16 · qa-status-flow · real app
Driven over CDP with a temp `ATRIL_HOME`, socket `qa-status-flow-photos` and a fake `claude` behind a fake `SHELL` (checked with `$SHELL -ilc 'command -v claude'` before launch): a new work on a repo with a queued idea read «en espera», header «shop-web», no «Cambio:»; a hand-written `done` in Spec read «te necesita» with «Sigue»; «Todos» kept the sidebar order with «Contexto 92 %» and «Compactar». Photos clipped 50 px above the bottom so the real quota bar stays out.
Check: none — a real-app drive recipe, not a rule

## 2026-12-16 · qa-libretto-repos · 4→5
spec-reviewer: amended criteria (W300, W1083, W132, V14) were left stale next to the new ones; W1187 named one file where any file under `.agents` counts and said nothing of an ignored folder; the missing-folder counts, a merged retro and the first-work-wins order were left to the builder. Settled with `(amended)` criteria and explicit clauses. Rule: a QA fix that changes a shown text greps every criterion quoting that text before writing a new one.
Check: src/main/libretto.test.ts «a missing repo folder is said as such, not as a missing libretto»

## 2026-12-16 · qa-libretto-repos · 6→7
work-reviewer: an idea started from the queue counted twice (queued in the checkout, in flight in its work); the empty lessons section flashed before the state answered and a missing folder's Problem outlived a repo switch; four clauses (no-origin base, tmux undo keeping the branch, «Actualizar» while pending, «Probar todo» retesting) had no assertion. All fixed and seen red. Rule: when two sources feed one count, say which wins for a name present in both.
Check: src/main/libretto.test.ts «works in flight in a work's folder count on the repo» · src/main/libretto.test.ts «a second retro goes to the open one»

## 2026-12-16 · qa-libretto-repos · real app
A fake `claude` resolved through a fake `SHELL` (`$SHELL -ilc 'command -v claude'` checked before launch) let Retro be pressed twice in the real app with no real agent: one `retro/<date>` work, pane command `sleep`. A missing repo folder is seeded by registering a path and removing it after launch.
Check: none — a real-app drive recipe, not a rule

## 2026-12-16 · merged-cleanup · 4→5
spec-reviewer: W1207 promised eight things (scope, triggers, queue, the close path, the push, the re-list) with two proofs; `kept` on a work whose folder later went would have said «Su carpeta sigue aquí» forever; `failed` claimed the session was already stopped while `removeWorkspace` refuses before the kill in four cases; the reaper's test had no importable seam; `test/**` and `vitest.config.ts` belonged to no capability. Settled: W1207 split into W1207 and W1211 with a tested `createSweeper` and a named ceiling for the triggers, a sweep drops `kept` from a gone folder, `failed` says nothing about the session, `reapTestServers` lives in test-helpers, `Governs:` gained both paths.
Check: src/main/cleanup.test.ts «a merged clean work is removed, its session closed and its branch kept» · src/main/cleanup.test.ts «sweeps queue one after another»

## 2026-12-16 · merged-cleanup · 6
The default-socket guard first went into `tmuxArgs()` and the full gate failed 14 tests that drive tmux functions through fake runners and start no process. A guard against reaching a server belongs where the process would start (`run`), not where the arguments are built. Its own red run (guard removed) then created a real server: the test points `TMUX_TMPDIR` at a temp folder and kills that folder's server in `finally`, so a broken guard can never reach the person's tmux.
Check: src/main/tmux.test.ts «without its own socket a tmux call throws and starts nothing»

## 2026-12-16 · merged-cleanup · real app
A temp `ATRIL_HOME` seeded with two `merged: true` worktree records on a scratch repo with a bare origin is enough to see the launch sweep for real: the clean one became a history line, the dirty one showed its reason in «Terminados», and «Volver a comprobar» after `git checkout -- a.txt` closed it too; both branches stayed.
Check: none — a real-app drive recipe, not a rule

## 2026-12-16 · merged-cleanup · 6→7
work-reviewer: `removeWorkspace` wrote back a records snapshot read before a seconds-long `git worktree remove`; harmless behind a click, a record-loser once a sweep reaches it unasked at launch. And one unreadable ignored folder threw out of the whole sweep, so no work got its reason. Both fixed, each seen red first. Lesson: a path that only a person could reach becomes concurrent the day a timer calls it; re-check its read-modify-writes and its throws then.
Check: src/main/cleanup.test.ts «a record written while a work is removed survives» · src/main/cleanup.test.ts «one work that cannot be read does not stop the sweep»

## 2026-12-16 · qa-blockers · 4→5
spec-reviewer: W646 and W23 still said the opposite of the change (Deny on 2, 25 steps); W523 left open whether the other step names stay in the accessibility tree; the word cut returned 41 characters for a long first word and said nothing about the `-n` suffix; `Date.now()` can repeat, so two reopens in one millisecond kept the terminal's key. Settled: both amended, names clipped like `.sr-only`, `cut` with a fixed formula and the suffix inside the 40, `openedAt = max(now, previous + 1)`. Rule: a change that alters a shown number or key amends every older criterion that names the old one, in the same document.
Check: src/renderer/reopen.test.ts «a reopen on a reused pane id attaches a new terminal»

## 2026-12-16 · qa-blockers · 6→7
work-reviewer: the B1 test counted three of the four panel sections; the big-branch warning never rendered in its fixture, so its key had no proof. Fixed with a 450-line fixture per work and a count of `.fbig`, seen red by giving it the assumed section's key. Rule: a test for «each section once» renders every section it names, and the mutation that proves it collides two of them.
Check: src/renderer/flow/assumed.test.ts «each panel section shows once across refreshes and leaves with its work»

## 2026-12-16 · qa-blockers · real app
A fresh worktree's `node-pty` is built for Node, not Electron: every terminal read «No he podido abrir la terminal» until `pnpm run rebuild`. Killing the private tmux server (`tmux -L <name> kill-server`) and pressing «Volver a abrir» reproduces B2 for real: the new server hands out `%0` again.
Check: none — a fresh worktree's native build, set up outside the repo's code

## 2026-12-17 · proof-video · 4→5
spec-reviewer: the line hung from `LibrettoFlow`, whose early returns (no flow, `sin-libretto`) would hide it and whose tab switch would remount and ask the forge again; W174's 60-s listing made a just-opened MR read as none with no button to retry; `stop()` promised «only what it started» while running `pkill -f <root>/node_modules`. Settled: the line lives above the tabs, the press lists again, the outcome names what `stop()` ends. Rule: a section that costs a network call lives where tab and stage changes do not remount it.
Check: none — spec placement decision, a reviewer judgment

## 2026-12-17 · proof-video · real app
A fresh worktree has no Electron binary (pnpm 11 skips build scripts) and node-pty built for Node, not Electron: `node node_modules/electron/install.js` and `pnpm -s run rebuild` once, or the terminal reads «No he podido abrir la terminal». A seeded tmux pane shows the Mac's host name in its status line: `set -g status off` on the socket before filming. The first attached page can die while Vite settles: attach again after 3 s. Late screencast frames after `stopScreencast` must be dropped before the folder goes. JPEG frames encode as `yuvj420p` unless the scale sets `out_range=tv`.
Check: none — recording-setup tips, only a real run shows them

## 2026-12-17 · proof-video · 6→7
work-reviewer: nothing against the contract; it noted `CLAUDE.md` condensed beyond the recipe (the 7000-byte cap of `harness.test.ts`), the video living outside the checkout, and untested `index.ts` wiring (the real-app video drives it).
Check: none — clean review, noted wiring untested by design

## 2026-12-17 · corrections-as-checks · 4→5
The cold spec review found every scan would have caught its own test file (it names the strings it hunts), `index.ts`'s ceiling depending on how lines are counted, and colours inside `@media` left undefined. Settled in the decision log before code: the scans skip `rules.test.ts`, lines are newlines, at-rules are descended into.
Check: src/main/rules.test.ts «drives attach verified, film only the window and tests use their own tmux» · src/renderer/theme.test.ts «colour literals live only in the token blocks»

## 2026-12-17 · bundle-libretto-cli · 4→5
spec-reviewer: W1140 rested four promises on two proofs and changed W98's pinned `dist` string without amending it; an env-wide `LIBRETTO_ROOT` would have reached the person's own CLI in split panes; the install command put the binary in `~/go/bin`, which W128's PATH never holds, so «Instalar» would fix nothing; W21/W70/W128 and init-libretto's «bundles no binary» were contradicted, not amended. Settled: a wrapper carries the root only with the bundled binary, the install links into `~/.local/bin`, amended criteria. Rule: a new tool row checks that its install lands on a folder W128 puts on PATH.
Check: src/main/doctor.test.ts «a missing libretto is a doctor problem with its install command»

## 2026-12-17 · bundle-libretto-cli · 6
The planned `tmux new-session -e PATH=…` was unnecessary: on tmux 3.7b a pane made by `new-session`, `respawn-pane` or `split-window` from outside tmux takes the requesting client's PATH, not the server's global one (tried by hand before writing code). The session test passed with no code and stays as a guard. Rule: before fixing an environment «leak», reproduce it with a two-line shell experiment.
Check: src/main/tmux.test.ts «a session sees the bundled libretto first on an older server»

## 2026-12-17 · bundle-libretto-cli · 6→7
work-reviewer: the script's direct-run block (the `LIBRETTO_SRC` override and the exit code) had no proof, and «never committed» was only a `.gitignore` line, true even for an already tracked file. Added a run of the script as a process and a `git ls-files` assertion. The Approach still promised the dropped `-e`. Rule: a script's `if (main)` block is code too: one test runs it as a process.
Check: scripts/build-libretto-bin.test.ts «run directly it reads LIBRETTO_SRC and exits non-zero on a missing source»

## 2026-12-17 · bundle-libretto-cli · real app
A reopened work's pane (fake claude on the recipe's fake shell, on a tmux server started earlier with `/usr/bin:/bin`) printed `command -v libretto` → `resources/libretto/bin/libretto`, ahead of Pau's own `~/.local/bin/libretto` in `which -a`. Hiding `footer.foot` with `page.addStyleTag` keeps the real quota out of the video without cropping.
Check: none — an observation from driving the real app with Pau's own libretto on his PATH; no test can hold his machine's setup

## 2026-12-17 · session-guard · 4→5
spec-reviewer: W1402 replaced A2's line without amending A2; in an automatic work Atril's own hook would have asked the person about a `gh pr create` the guard refuses in the same instant (W59 vs the guard); a `fail` block line silently feeds W292's repeat memory; the bundle test restated W29. Settled: A2 amended, no `ask` for a refused call (W1406), the W292 effect stated. Rule: a new verdict on a hook event names every other output the same hook already writes for that event.
Check: src/main/agent.test.ts «a request the guard refuses is not asked about»

## 2026-12-17 · session-guard · 6
Making Atril's hook ask `libretto` put every test file one PATH lookup away from Pau's own CLI, and a global fake in `test/setup.ts` that answered everything turned `it.runIf(libretto --help)` on and broke the real-init test. The fake answers only `guard` and hands other subcommands to the next `libretto` on PATH with its own folder removed. Rule: a test double put on PATH for every file forwards what it does not fake.
Check: src/main/libretto.test.ts «the real libretto init bootstraps a temp repo»

## 2026-12-17 · session-guard · real app
The first recording's hooks wrote `activity/` and `state/` files into Pau's real `~/.atril`: the seed started the recipe's tmux server from the drive script, whose env has no `ATRIL_HOME`, so the agent pane (and every hook it fires) fell back to `~/.atril`. Earlier videos fired no hook and never showed it. Removed the two files (an id no real work has); the seed now starts the server with `ATRIL_HOME` and `ATRIL_TMUX_SOCKET`, and the fake claude refuses to fire hooks without `ATRIL_HOME`. Rule: a recording whose fake agent fires hooks starts its tmux server with the temp `ATRIL_HOME` in its env.
Check: none — the seed is the caller's code in a scratch drive script; `launch()` in scripts/cdp-record.mjs does not start the server

## 2026-12-17 · session-guard · 6→7
work-reviewer: every cited proof passed; it flagged the W1400 untested line and the lessons still uncommitted (they land in the landing commit) and the «a rerun leaves no diff» ceiling as unverified by it. Rerun by hand: `bundle-libretto.mjs main` rewrote only the two files Atril keeps (restored with `git checkout`), `hooks/hooks.json` unchanged. Rule: a ceiling a reviewer cannot run is rerun by the builder and its output named.
Check: src/main/libretto-bundle.test.ts «the bundle is libretto at its recorded commit plus atril's patches»

## 2026-12-17 · corrections-as-checks · 6→7
The work-reviewer slipped past W1309 with `execSync("screencapture …")` and a double-quoted `"tmux"`, and past W1308 with an untracked hook: a scan that matches one spelling is prose with a regex. Fixed: any line naming screencapture needs `-l`, both quote styles count, hooks and tests are read from disk (each mutation seen red). Two lesson links pointed at a test that guards a neighbour of the lesson; now `none` with the reason.
Check: src/main/rules.test.ts «drives attach verified, film only the window and tests use their own tmux» · src/main/rules.test.ts «nothing automatic starts the evals»

## 2026-12-17 · corrections-as-checks · 6
`findings.test.ts` compared the findings section's position with the assumed decisions before that section had loaded, and failed under load. Fixed by waiting for both sections; a flake with a missing wait is a test bug, not machine noise.
Check: src/renderer/flow/findings.test.ts «the panel lists the review findings with their state»

## 2026-12-17 · flaky-tests · 6
The «flaky» focus and boxes tests were a real stale closure: `App.tsx` re-subscribed to menu actions in a `useEffect` after each render, and React runs that effect in a later task than the DOM commit, so an action fired as soon as the rows showed hit the previous render's empty list (probe: «select missed: workspaces in closure 0» in every red run). Now one subscription calls a `useEffectEvent`. Rule: an IPC listener that reads render state subscribes once; a flake that only shows under load is a gap someone can hit, not noise.
Check: src/renderer/focus.test.ts «the app listens to the menu once for its life» · src/renderer/focus.test.ts «a menu action right after a render reads that render»

## 2026-12-17 · flaky-tests · 6
Three main-side flakes were tests reading before the write they check: a «hook moved on» timer started before `answerLanded` (beaten by slow tmux), a state file read once its sibling activity line existed, and a pause mark written before macOS had armed the folder's `fs.watch` (FSEvents reports nothing written before it is armed). Each was replayed red on purpose (a 150 ms slower runner, a 300 ms delayed hook write, 10 busy loops) before the fix. Rule: wait for the event you check, driven by the action that causes it; after `watch()`, probe until the watcher answers before writing what it must see.
Check: src/main/status-answers.test.ts «a card answer counts only once the agent leaves the prompt» · src/main/status-lifecycle.test.ts «a pause drops the stuck line from the feed without a hook event» · src/main/activity.test.ts «stop quotes the last thing claude said»

## 2026-12-17 · mutation-testing · 6
The first `pnpm mutate` on this branch's own lines failed on code the suite «covered»: adb in an SDK folder was never found by any test (6/6 mutants survived), and four menu actions in `App.tsx` had a branch no test could tell apart (⌘↩ in a textarea outside the composer, the last closed box, ⌘⇧A away from Trabajo, ⌘L on a folded panel). `burst.ts` had no test of its own (75%), and `findings.ts` carried a flag two mutants proved dead. Rule: a change to logic passes `pnpm mutate` (≥ 80% per file); a survivor gets a test that fails when the mutant is applied by hand, or one allowlist line saying why it cannot.
Check: scripts/mutate.test.ts «a file under the floor or with an unjustified survivor fails» · scripts/mutate.test.ts «the mutation gate stays out of pnpm test and is a written gate»

## 2026-12-17 · mutation-testing · 6
Stryker's vitest runner runs in worker threads: two tests that stub `HOME` broke its dry run, because `os.homedir()` reads the process-wide env and never sees a thread's own `HOME`. And its sandbox inside the repo (`.mutation/tmp`) was linted and would have been collected by vitest. Rule: a tool that copies the repo into itself gets its folder ignored by eslint, vitest and git on day one; code reads `HOME` through `userHome()`.
Check: scripts/mutate.test.ts «the tests that stub HOME pass in threads, as Stryker runs them» · src/main/paths.test.ts «the user home is HOME when set, else the system one»

## 2026-12-17 · fast-gates · 6
The gate's 3 minutes were not spread evenly: 38 of 174 test files start real processes (tmux, git, node) and held 88% of the file time; the other 136 took 79 s of it, and had to wait behind them in one 4-worker pool. Measured before touching anything (a probe logged each `child_process` call by test file), the split was a list, not a guess. And a faster gate ran more at once and exposed one more `fs.watch` arming race (a burst test with 0 refreshes). Rule: measure per file first; a test file that starts a process lives in `SLOW`, and the `unit` project refuses one that does not say so; after `watch()`, `untilWatched` before the writes it must see.
Check: test/no-spawn.test.ts «a unit test that starts a process is refused» · test/no-spawn.test.ts «every test file runs in exactly one project and pnpm test runs both»

## 2026-12-17 · test-teardown · 6
Every tmux test already killed its socket in `afterEach`, and a server still spun for 26 h at 98% CPU: a test that timed out left `openWorktree` running, `afterEach` killed a server that did not exist yet, and the pending `new-session` started it afterwards in a folder already deleted. A kill-once teardown cannot see a late start. Now each `tmuxSock()` name goes on a file list (`afterAll(killMine)` in `test/setup.ts`) and a run registry the `slow` project's `globalSetup` sweeps at the end: it kills what still answers and fails the run naming it. Interrupting `pnpm mutate` replayed the leak at once (a server 8 s old, found in its registry). Rule: a teardown for a process a test starts asynchronously runs again after the file and after the run, and acts only on names the run recorded.
Check: test/tmux-leaks.test.ts «a real run kills what a file forgot and fails on what escaped it» · test/tmux-leaks.test.ts «a server started after its test ended dies with the file»

## 2026-12-17 · test-teardown · 4→5
spec-reviewer: every proof called `sweep()` or `killMine()` directly, so deleting `afterAll(killMine)` or the teardown's throw, or the env never reaching a worker, would have stayed green; the subagents probe contradicted W1324's wording. Settled: one inner vitest run per case (seen red with each wire cut), W1324 amended to allow a `poke`. Rule: a promise about a run's exit code is proven by a run, not by the function the run calls.
Check: test/tmux-leaks.test.ts «a real run kills what a file forgot and fails on what escaped it»

## 2026-12-17 · test-teardown · 6→7
work-reviewer: a server ending between the liveness check and `kill-server` threw out of the sweep, skipping the remaining kills; restoring an unset env with `= undefined` stores the string "undefined". Both fixed. Rule: a cleanup loop survives each step failing; an env var is restored by `delete` when it was unset.
Check: none — rare races in test tooling, no deterministic replay

## 2026-12-17 · faster-slow-tests · 6
Splitting `status.test.ts` (77 s) and `agent.test.ts` (55 s) into eight files took the largest file to 23 s and left the `slow` wall where it was (81–84 s before, 81–82 s after, interleaved against a worktree at the contract commit): the files add up to ~315 s and four workers cannot beat ~79 s. Six workers ran 69–75 s but went red twice in four rounds on `fs.watch` arming races in flow tests, so four stay. And `watchFlow` debounces 500 ms: `untilWatched` probing every 100 ms restarted the debounce forever until it learned a period. Rule: before splitting for speed, compare the floor file with the sum of file times over the worker count; a debounced watcher is probed slower than its debounce.
Check: src/main/rules.test.ts «the split status and agent tests keep every title» · src/main/flow/watch.test.ts «file change updates the stage»

## 2026-12-17 · faster-slow-tests · 4→5
spec-reviewer: a frozen list of titles without files could not fail a test in the wrong file, a gate-file criterion proven by tests that pass with `sleep 1` too, and a `test/` harness that the tmux scan saw as neither test side nor main side. Settled: `(file, describe, title)` triples plus `SLOW` membership, a scan for fixed `sleep 1`–`9`, `test/**` as test side; each seen red by a hand mutation. Rule: a proof for a structural promise is a scan that fails on the old structure.
Check: src/main/rules.test.ts «status tests cue their panes instead of sleeping»

## 2026-12-17 · faster-slow-tests · 6
A before-worktree with `node_modules` symlinked to the main one let `scripts/mutate.test.ts` (`pnpm vitest` with `CI=1`) purge and relink the shared install: Electron's binary went and six renderer test files failed with «Electron failed to install correctly» until `node node_modules/electron/install.js`. Rule: a comparison worktree gets its own `pnpm install --offline`, never a link to the live `node_modules`.
Check: none — a measurement-setup mistake, no code path to test

## 2026-12-18 · faster-slow-tests · 7
Paid twice: recording the before/after video, the next session linked a before-worktree's `node_modules` again, and Electron's `dist` was gone afterwards (`node node_modules/electron/install.js` restored it). A rule only in the ledger was not read at the moment it mattered. Rule: the timing video measures the before tree from its own `pnpm install --offline`, and the run is followed by `eza node_modules/electron/dist`.
Check: none — measurement setup outside the repo's code

## 2026-12-18 · prune-tests · 4→5
The search for redundant tests (a subset scan of `expect` lines over 928 tests in 180 files, plus a read of the pure-module tests) found one candidate, `src/main/ui.test.ts` «starts with the tutorial pending and the automatic theme», and its removal left all 181 mutants of `ui.ts` with the same status. spec-reviewer: it is still the only whole-object assertion on `readUi`'s missing-file path (the first launch, where the tutorial must show); Stryker makes a single `{}` mutant there, killed by the corrupt-file test's `.theme` check, so a catch branch returning `tutorialSeen: true` would pass every remaining test. Kept; nothing removed, the change closed without landing a criterion. Rule: mutation equality is necessary, not sufficient, to call a test redundant: the covering test must assert the same fields on the same path, read in the code, not inferred from the mutant list.
Check: none — a judgment about test coverage; the search and the reasons are here, not in code

## 2026-12-18 · session-guard · merge
Re-syncing the payload with `node scripts/bundle-libretto.mjs main` while merging overwrote Atril's own `find-work/tracker.md` and `review-work/SKILL.md` with Libretto's, and Libretto's tracker carries a real work identifier into a public repo. The bundle test caught it; both files were restored from the branch. Rule: after a payload sync, run the bundle tests and the identifier scan before staging.
Check: src/main/libretto-bundle.test.ts «the bundle is libretto at its recorded commit plus atril's patches»

## 2026-12-22 · sync-libretto-payload · 6→7
Class: should-fix · always · sticks
work-reviewer: box 2 changed `src/preload/activity-i18n.ts` and shipped with no mutation score, its closing line saying Stryker could not run. The cause was in the tests: `i18n.test.ts` scans the source on disk, and under `pnpm mutate` that source is Stryker's instrumented copy, so the scans failed the dry run and the file had never been mutated at all (12 survivors were waiting). Rule: a tool that cannot run on a file is a defect to fix, not a line to write in the closing note.
Check: src/preload/i18n.test.ts «every hook line reads in english, and only a whole line matches»

## 2026-12-22 · lock-atril-worktrees · 6→7
Class: should-fix · always · sticks
work-reviewer: both boxes still open, no mutation score recorded. The seam was launched while `pnpm mutate` was still running, so the boxes had nothing to close on yet. Fixed: the run finished (two survivors, then one more, all killed by tests), and both boxes closed with their scores. Rule: close the boxes, with the mutation score observed, before launching the work-reviewer; a review over open boxes reviews a claim nobody made yet.
Check: none — an ordering of the flow's own steps, which phase 6 owns; no gate can see when a subagent was launched

## 2026-12-22 · lock-atril-worktrees · 6→7
Class: nit · always · self-heals
work-reviewer: both boxes landed in one commit, so history does not show box 2 built after box 1. Not fixed: each box carries its own proof, forced red separately, and splitting a green commit buys no evidence.
Accepted: the frequency is not rare — fixing it is a rewrite of a green commit for a history detail; the next change commits per box again.
Check: none — accepted, not a rule to enforce

## 2026-12-21 · lens-classification · 6→7
Class: nit · rare · sticks
work-reviewer: M54's clause «a draft with no frequency or healing after those that have them at its severity» had no test — every draft in the order test had all three words — and Stryker makes no mutant for the ternary's fallback, so the 100% on the changed lines said nothing about it. Fixed: the order test rewrites one stored draft without its words and reads the list again. Rule: a 100% on changed lines covers the mutants Stryker made, not every branch; read each clause of a criterion against its test.
Check: src/main/forge/lenses.test.ts «drafts are listed blocks first»

## 2026-12-22 · scan-rows · 6→7
Class: blocks · always · sticks
work-reviewer: a row's step froze as soon as a work was selected. The rows reused `flow.get`, which in main watched one work and closed every other; the approach said «one get per work, then pushes» without reading the handler, and the renderer test's mock pushed for everyone. «All agents» had the same bug. Fixed: main watches each asked work until it is forgotten. Rule: before reusing an IPC call for many ids, read what its handler does to the others; a mock proves only the window's half.
Check: src/main/flow/watch.test.ts «every asked work keeps telling its step until it is forgotten»

## 2026-12-22 · scan-rows · 6→7
Class: should-fix · sometimes · sticks
work-reviewer: closing a merged work asked for the other merged ones and closed the selected work's watcher, leaving its panel stale. Same cause and same fix; the list no longer asks for merged works, whose step it does not show.
Check: src/main/flow/watch.test.ts «every asked work keeps telling its step until it is forgotten»

## 2026-12-22 · calmer-window · 6→7
Class: should-fix · sometimes · sticks
Moving a strip into the top bar took its padding away, and `overflow: hidden` then cut the keyboard's focus ring of its buttons: a box that hides its overflow needs 4 px for the ring.
Check: src/renderer/nextup.test.ts «the strip never wraps»

## 2026-12-22 · spec-to-jira · 6→7
Class: should-fix · rare · sticks
A button disabled while it waits is not a guard: the panel forgets it when another work is chosen. An outward write
that must happen once is guarded in main, where the request lives.
Check: src/main/flow/tojira.test.ts «publishing posts once and then updates the same comment»

## 2026-12-22 · spec-to-jira · 6→7
Class: should-fix · always · sticks
The contract named a stale scope line in another capability and no delta carried it, so nothing would have applied it.
Check: none — the landing reads the contract's «In» list; no tool can tell a named line from an edited one

## 2026-12-22 · spec-to-jira · 6→7
Class: nit · rare · sticks
Two refusals that go away by themselves had no button to look again.
Check: src/main/flow/tojira.test.ts «a contract that cannot be published says why and keeps the record»

## 2026-12-22 · split-po-task · 6→7
Class: blocks · sometimes · sticks
«Finished» was counted from the rows left, so removing the one that failed finished the job with its content lost. An
end state asks the same rule that lets the work start, not a count.
Check: src/renderer/inbox/split.test.ts «the person edits the split and creates it»

## 2026-12-22 · split-po-task · 6→7
Class: should-fix · rare · sticks
Taking something of the same name as «already made» drops what is different in it. A match by name is confirmed by content.
Check: src/main/jira/split.test.ts «the approved split is created under the task, once each»

## 2026-12-22 · split-po-task · 6→7
Class: should-fix · rare · sticks
After a write that failed, «nothing was created» is not known: the request may have arrived. Say what was confirmed.
Check: src/renderer/inbox/split.test.ts «the person edits the split and creates it»

## 2026-12-22 · split-po-task · 6→7
Class: nit · rare · sticks
`c in list` accepts «length». A position from outside is checked as an integer within bounds.
Check: src/main/jira/split.test.ts «the approved split is created under the task, once each»

## 2026-12-23 · short-window-card · 6→7
Class: should-fix · sometimes · sticks
Hiding something under a condition also amends the criterion that says when it shows. Before landing, search the spec for
each selector and number the change touches, not only the criterion it set out to change.
Check: none — a sentence elsewhere that stops being true; reviewer judgment

## 2026-12-23 · short-window-card · 6→7
Class: nit · sometimes · sticks
An outcome repeated the number its criterion had (180 px), and only the criterion was amended.
Check: none — a sentence elsewhere that stops being true; reviewer judgment

## 2026-12-23 · tidy-all-and-repos · 6→7
Class: nit · rare · sticks
The criterion promised a measurement at two sizes and the evidence recorded a look at one. The closing line answers each
thing its criterion says the drive does.
Check: none — prose against prose; reviewer judgment

## 2026-12-23 · quick-first-run · 5→6
Class: should-fix · always · sticks
A criterion that changes a command another criterion quotes amends that one too. Search the spec for the command itself
(`brew install`), not only for the function that runs it.
Check: none — a sentence elsewhere that stops being true; reviewer judgment

## 2026-12-23 · quick-first-run · 6→7
Class: nit · always · sticks
Rewriting a list in `CLAUDE.md` to make room is part of the change: the scope names it.
Check: none — prose against prose; reviewer judgment

## 2026-12-23 · quick-first-run · 6→7
Class: nit · rare · sticks
«Nothing shows yet» is a clause like the others: assert the step is empty while the answer has not arrived.
Check: src/renderer/setup.test.ts «a new person sees what is left to start»

## 2026-12-23 · read-evidence · 5→6
Class: should-fix · sometimes · sticks
A button that sends to the agent also meets a stopped one: its answer may carry `fix: 'reopen'`, where «Try again» cannot
work. Use `ReplyProblem`, as the composer does.
Check: src/renderer/flow/proofvideo.test.ts «the warning asks the agent for the video»

## 2026-12-23 · read-evidence · 6→7
Class: should-fix · sometimes · sticks
Two calls that write one state can answer in either order: starting one drops the other's pending answer.
Check: src/renderer/flow/proofvideo.test.ts «a check still out when the agent is asked does not bring the button back»

## 2026-12-23 · read-evidence · 6→7
Class: nit · always · sticks
A spacing rule on a shared component is checked with each of its shapes (with detail, inside a card), not only the one on screen.
Check: none — layout by eye; reviewer judgment

## 2026-12-23 · read-evidence · 6→6
Class: nit · rare · sticks
A test that asserts something is NOT called after a state change lets React's effects run first (`await act(async () => undefined)`): the screen
changes before the effect that unsubscribes, and under load the difference shows.
Check: src/renderer/setup.test.ts «signing in ticks its step on the way back»

## 2026-12-24 · to-review · 6→6
Class: should-fix · always · sticks
Two siblings with the same React `key` (the work's id) leave an orphan copy on screen when one of them goes. A keyed element passed as a prop
lands among the siblings of the place that shows it: prefix its key.
Check: src/renderer/review.test.ts «a waiting work keeps it folded and other states have no card»

## 2026-12-24 · to-review · 6→6
Class: should-fix · sometimes · sticks
A new block above the terminal is measured at 640 px high with every other block that can show beside it: rules read from the CSS were green while the
composer sat 60 px outside the window.
Check: src/renderer/review.test.ts «the card leaves the terminal its room»

## 2026-12-24 · to-review · 6→7
Class: should-fix · sometimes · sticks
Room kept for the terminal counts everything drawn inside its pane (the question strip too), measured with a question on screen.
Check: src/renderer/review.test.ts «the card leaves the terminal its room»

## 2026-12-24 · to-review · 6→7
Class: nit · sometimes · sticks
A folded block's test uses data that would show if it were not folded: with zero uncommitted files the leak was invisible.
Check: src/renderer/review.test.ts «a waiting work keeps it folded and other states have no card»

## 2026-12-24 · to-review · 6→7
Class: nit · sometimes · sticks
A box that opens from a button gives the focus back to it on every way out.
Check: src/renderer/review.test.ts «sending it back tells the agent what is missing»

## 2026-12-24 · to-review · 6→7
Class: nit · rare · self-heals
`run` never rejects: a `stdout` used without looking at `code` turns a failure into missing data.
Check: src/main/flow/review.test.ts «an unknown work or a failed read has no review»

## 2026-12-24 · to-review · 6→7
Class: nit · rare · sticks
Each clause of a criterion gets its assertion, the CSS ones too: a two-line cut and a re-read had none.
Check: src/renderer/review.test.ts «a change of the flow reads the work again»

## 2026-12-24 · to-review · 6→6
Class: should-fix · rare · self-heals
`git status` in a work's folder takes `index.lock` for a moment, and the agent's `git add` fails if it lands then: read with `--no-optional-locks`.
Check: none — a race; seen once as a flake of review.test.ts

## 2026-12-24 · project-sidebar · 6→7
Class: should-fix · sometimes · sticks
A button added after a flexible row squeezed it instead of wrapping under it.
Check: src/renderer/projects.test.ts «a work is one card»

## 2026-12-24 · project-sidebar · 6→7
Class: should-fix · sometimes · sticks
One list became one per project, and the first to mount took a request meant for another; the owner's group could also be folded or filtered out.
Check: src/renderer/projects.test.ts «a close asked from outside opens on its own work»

## 2026-12-24 · project-sidebar · 6→7
Class: should-fix · sometimes · sticks
A panel that can now be hidden at any width was opened by one caller only through the drawer.
Check: src/renderer/panel.test.ts «copying the report brings back a hidden panel»

## 2026-12-24 · project-sidebar · 6→7
Class: nit · sometimes · sticks
While filtering, a heading saved a fold nobody saw and counted only what matched.
Check: src/renderer/projects.test.ts «a long list can be filtered»

## 2026-12-24 · project-sidebar · 6→7
Class: nit · rare · sticks
A cut by code unit split an emoji, and the approach promised a check of the stored title that was not written.
Check: src/main/title.test.ts «a work keeps the first line of what was asked»

## 2026-12-24 · agent-chat · 6→7
Class: should-fix · rare · sticks
A pattern over text from outside matched the same spaces two ways: one odd line froze the window for 90 seconds. The test for loose marks did not try long gaps.
Check: src/renderer/markdown.test.ts «a long text of loose marks is drawn at once»

## 2026-12-24 · agent-chat · 6→7
Class: should-fix · always · sticks
A listener was added again each time the window changed work, because the mark that it was there was cleared with the follow.
Check: src/main/chat.test.ts «a window follows one work at a time»

## 2026-12-24 · agent-chat · 6→7
Class: should-fix · sometimes · sticks
What a sent message had to ignore was kept in a component that is mounted again on every change of view, so an older equal message stood for it.
Check: src/renderer/chat.test.ts «what I sent survives changing work and view»

## 2026-12-24 · agent-chat · 6→7
Class: should-fix · always · sticks
Who says what was told only by the side of the screen.
Check: src/renderer/chat.test.ts «a screen reader hears each new answer once»

## 2026-12-24 · agent-chat · 5→6
Class: should-fix · always · sticks
Two siblings shared a React key, and a stopped work showed its bar twice and lost its error.
Check: src/renderer/chat.test.ts «the centre shows the conversation»

## 2026-12-24 · project-sidebar · 6→7
Class: should-fix · always · sticks
The mark of a finished work was called `review`, the class of the «To review» card, and the card's box was drawn inside its row. No test sees a style; the real app did, with a finished work in the list.
Check: src/renderer/projects.test.ts «a row's mark wears no other part's style»

## 2026-12-24 · project-sidebar · 6→7
Class: should-fix · always · sticks
«To review» was painted with a colour token nobody had defined, so it inherited the text's colour. The browser says nothing about an unknown token.
Check: src/renderer/projects.test.ts «every colour the styles use is defined»

## 2026-12-24 · new-look · 5→6
Class: should-fix · always · self-heals
Every launch driven by a script read the person's real quota, until Claude answered «too many requests» and their own app lost the number too. Only the photo mode had a made-up quota.
Check: src/main/usage.test.ts «a launch driven by a script never reads the real quota»

## 2026-12-24 · chat-alive · 6→7
Class: should-fix · always · sticks
The proof of an effect only counted its elements: with the animation gone from the stylesheet, or its numbers from the root, it still passed. A proof of something CSS does reads the rule that does it.
Check: src/renderer/alive.test.ts «what the agent says arrives word by word»

## 2026-12-24 · chat-alive · 6→7
Class: should-fix · sometimes · sticks
A button that leaves the page under whoever pressed it takes the focus to nowhere. Whoever removes it says where the focus goes.
Check: src/renderer/alive.test.ts «an effect never holds anyone back»

## 2026-12-24 · new-look · 6→7
Class: blocks · always · sticks
A title hidden for the eye kept being where ⌘J put the focus. What loses its look must lose its place in the keyboard's path too.
Check: src/renderer/panel.test.ts «the Libretto panel hides at any width and stays hidden»

## 2026-12-24 · new-look · 6→7
Class: should-fix · rare · sticks
A dialog drawn inside a panel disappeared with it, edits and all. A dialog hangs from the page, not from what opened it.
Check: src/renderer/flow/panel.test.ts «the steps show as six named segments on top of the panel»

## 2026-12-24 · new-look · 6→7
Class: should-fix · sometimes · self-heals
What refreshed «on the way out of Settings» went stale once it stayed on screen beside it.
Check: src/renderer/look.test.ts «the projects beside Ajustes follow what changes there»

## 2026-12-24 · new-look · 6→7
Class: should-fix · always · sticks
A rule for every screen's column caught the one page that needs all the width; the photos had no opened MR.
Check: src/renderer/screens.test.ts «every screen shares one width and left edge»

## 2026-12-24 · new-look · 5→6
Class: blocks · sometimes · sticks
Nine amended criteria were written as notes («X becomes Y»); landing replaces the whole criterion, so each would have erased the text it meant to correct.
Check: scripts/land.test.ts «a criterion that mentions the word is new, a marked one replaces»

## 2026-12-24 · see-code · 6→7
Class: blocks · sometimes · sticks
The code of a file with an accent or a space in its name could not be shown: the check compared the name git prints in a diff, which it quotes or trims in its own way. Git's text is for people; names come from `-z`, and the tests of anything that reads git carry one odd name and one personal setting.
Check: src/main/code.test.ts «one file is read whole with its changes»

## 2026-12-24 · see-code · 6→7
Class: should-fix · always · sticks
«See it large» changed nothing: an id in `:has()` outweighs every class after it. Styles select by class or attribute, never by id.
Check: src/renderer/code.test.ts «the code can be seen large and gives the chat back»

## 2026-12-24 · chat-media · 6→7
Class: should-fix · always · sticks
«Captura 3 de 6» opened «1 de 4»: the dialog walked what was loaded and the strip counted what there was, and the proof had three captures where the strip folds at four. A test of anything that folds or pages goes past the fold.
Check: src/renderer/media.test.ts «the large view goes through the captures not drawn yet»

## 2026-12-24 · chat-media · 5→6
Class: blocks · sometimes · sticks
A limit taken for one kind of line (4 MB) would have hidden real messages with a picture (6.2 MB seen among 6,784). A limit on data from outside is set by measuring real data, sizes only.
Check: src/main/media.test.ts «a picture is read again from its place»

## 2026-12-24 · qa-list · 6→7
Class: blocks · sometimes · sticks

Text pasted into an agent's pane ends in Enter, and with a permission on screen that Enter says yes. Every path that types into a pane first asks what the agent waits for, and refuses unless it is at its prompt.
Check: src/main/qa-report.test.ts «a bug reaches the agent pane as one bracketed paste»

## 2026-12-24 · qa-list · 6→7
Class: should-fix · sometimes · sticks

A «sending» flag kept in one card let the same thing be sent again from its twin on another screen. What must happen once is guarded by what it acts on, not by the component that shows it.
Check: src/renderer/qa-list.test.ts «a failing run can be fixed and tested again»

## 2026-12-24 · qa-list · 6→7
Class: should-fix · always · sticks

A screen kept mounted behind another goes on asking. A poll takes «on screen» as an argument, and a test counts its calls from another screen.
Check: src/renderer/qa-list.test.ts «a run that changes place in the conversation stays as it was»

## 2026-12-24 · see-spend · 6
Class: should-fix · always · sticks

A new block took the class `left`, which is the sidebar's column: its rules went both ways, a line in the strip and squeezed buttons in the sidebar, and every test passed. Before naming a class, search it in `styles.css`; look at the whole window in the photo, not only at what is new.
Check: src/renderer/footer.test.ts «nothing in the strip takes a name of the columns»

## 2026-12-24 · see-spend · 6→7
Class: should-fix · sometimes · sticks

«A model without a price» was read off any unknown name, also when the message had used nothing: a turn cut short made the card warn of missing money. Before warning that something is left out, check that there was something.
Check: src/main/cost.test.ts «usage is totalled once per message and priced by model»

## 2026-12-24 · see-spend · 6→7
Class: nit · rare · sticks

A popover that listens to Escape on the whole document also closes when Escape was for what is on top of it. The listener goes on the popover.
Check: src/renderer/footer.test.ts «the card tells what the tokens went on»

## 2026-12-24 · see-subagents · 6→7
Class: should-fix · sometimes · sticks
A request kept in a parent's state («choose this one and focus it») is applied again each time the child mounts: hand it over once and clear it.
Check: src/renderer/chat/team.test.ts «a row and a branch open the same place»

## 2026-12-24 · see-subagents · 6→7
Class: should-fix · sometimes · sticks
«Shown» was asked to the screen alone; «Todos», the large box and the large code hide the same place. What polls asks whether its own box is visible.
Check: src/renderer/chat/team.test.ts «the team is asked only while somebody looks»

## 2026-12-24 · see-subagents · 6→7
Class: should-fix · always · sticks
A state told by a colour and an `aria-hidden` icon does not exist for a screen reader: say it in words beside the name.
Check: src/renderer/chat/team.test.ts «each row says what it does now, and then what it answered»

## 2026-12-24 · see-subagents · 6→7
Class: should-fix · rare · sticks
The proof that a late answer is ignored unmounted the component, so it passed without the guard: make the old answer land after a newer one, in the same place.
Check: src/renderer/chat/team.test.ts «the team is asked only while somebody looks»

## 2026-12-24 · effort-bar · 6→7
Class: blocks · always · sticks
A level moved from the refused list to the allowed one, and a test in another folder still listed it as refused. The narrow run did not reach it: when a closed list changes, search every test that names its values.
Check: src/main/jira/start.test.ts «an unknown effort is refused before anything runs»

## 2026-12-24 · effort-bar · 6→7
Class: blocks · sometimes · sticks
A message sent while the agent's process was about to be replaced was typed into the old one, or into one still drawing its prompt, and was lost. Everything Atril types now goes through one function that knows of the change.
Check: src/main/tune.test.ts «words sent around a change reach the agent»

## 2026-12-24 · effort-bar · 6→7
Class: should-fix · sometimes · sticks
The state shown was used to decide whether to restart: a merged work reads «done» whatever its agent does, so a permission could be cut. A decision about the process reads the hook's own state.
Check: src/main/tune.test.ts «what is not a wait is never cut»

## 2026-12-24 · effort-bar · 6→7
Class: should-fix · sometimes · sticks
A paused agent with a command in the background, a choice made while the process was being replaced, and a dead pane were three ways to cut, lose or freeze a change.
Check: src/main/tune.test.ts «what is not a wait is never cut»

## 2026-12-24 · effort-bar · 6→7
Class: should-fix · sometimes · sticks
The card compared with the work as it was on closing, not on opening: only looking could arm a spent «Permanent» again. And Escape did nothing after a press on its text, nor did the focus leaving close it.
Check: src/renderer/effort.test.ts «every way out asks once, and looking asks nothing»

## 2026-12-24 · effort-bar · 6→7
Class: should-fix · always · sticks
The notice of a spent share, the head of a stuck stop and the reopening at the top level had no test: the code was right and nothing would have said otherwise.
Check: src/main/notify.test.ts «every type is titled by what it is about»

## 2026-12-24 · project-sidebar · 6→7
Class: blocks · always · sticks
A surviving mutant («onAsked?.()») was a caller that never passed it: closing a merged work from Avisos opened its confirmation inside a folded group. An optional callback hides whoever forgot it.
Check: src/renderer/projects.test.ts «a close asked from outside opens on its own work»

## 2026-12-24 · new-look · 5→6
Class: blocks · always · sticks
The rule for the screens' one column also caught the panels and dialogs that float over the window: a 440 px detail measured 890, and the dark behind a question left the sides lit. A rule for every child of a screen names what is not in its flow.
Check: src/renderer/screens.test.ts «every screen shares one width and left edge»

## 2026-12-24 · skills-room · 6→7
Class: should-fix · rare · self-heals
After agreeing to drop unsaved text to make a copy, a copy that failed left the editor open with the text and the question already spent. What the person agrees to lose is dropped then, not when the next step works.
Check: src/renderer/skills/room.test.tsx «a piece that is not yours gives you a copy»

## 2026-12-24 · skills-room · 6→7
Class: should-fix · rare · sticks
Two skills can share a name in their header, and «Duplicar» asked for one by name: it could copy the other. A request names what is on disk by its path, matched against the list.
Check: src/main/skills/trash.test.ts «a copy is one's own and keeps the rest»

## 2026-12-24 · skills-room · 6→7
Class: should-fix · rare · sticks
The parser trims the header's first line, so a byte order mark passes; the rename wanted it bare and left the old name. A second reader of the same header accepts what the first one accepts.
Check: src/main/skills/trash.test.ts «a copy is one's own and keeps the rest»

## 2026-12-24 · skills-room · 6→7
Class: should-fix · rare · sticks
The cap of 5000 files was in the code and not in the contract: a limit that changes what the person gets is a promise too.
Check: src/main/skills/trash.test.ts «a link, a big folder and an occupied path»

## 2026-12-24 · skills-room · 6→7
Class: should-fix · rare · self-heals
The way back of a write is a write: «Deshacer» ran with the switches live, and two writes share one temporary file. And a control held with `disabled` throws the keyboard's focus away: `aria-disabled`.
Check: src/renderer/skills/room.test.tsx «what nobody uses goes off at once and comes back»

## 2026-12-24 · skills-room · 6→7
Class: nit · rare · sticks
Two files written «all or none» were only checked together: the second rename failing left the first changed. What was replaced goes back.
Check: src/main/skills/skills.test.ts «many change in one write or none does»

## 2026-12-24 · skills-room · 6→7
Class: nit · rare · sticks
The half-made folder sat inside the one Claude Code reads: a quit there left a skill nobody made. Temporaries go beside it, and a file is put in place without replacing.
Check: src/main/skills/trash.test.ts «a skill goes to the trash and comes back»

## 2026-12-24 · skills-room · 6→7
Class: nit · always · sticks
A tab needs its panel, a clause its line in the cited test, and what runs on launch a test of the launch.
Check: src/renderer/skills/room.test.tsx «two views share one search»

## 2026-12-24 · project-sidebar · 6→7
Class: blocks · rare · sticks
A test that opens three works at once failed one run in several, and looked like load. Repeated alone with Atril's own git arguments, `git worktree add` failed too: it reads another's half-written data. An intermittent red is a finding until its cause is known.
Check: src/main/workspaces.test.ts «several works at once make their folders one after another»

## 2026-12-24 · while-away · 6→7
Class: blocks · always · sticks

A new class named with a common word (`.back`) took over two buttons that already used it. Searching the stylesheet for `.back {` was not enough: the uses were `.mr-page .back` and plain `className="back"`. Search the name in the components too.
Check: src/renderer/notices/back.test.tsx «the card fits a small window»

## 2026-12-24 · while-away · 6→7
Class: should-fix · sometimes · sticks

What floats over every screen has to be tried with a dialog open, with the keyboard and with its subject opened by another way: the card failed the three.
Check: src/renderer/notices/back.test.tsx «a row opens its work and understood marks all as read»

## 2026-12-24 · while-away · 6→7
Class: should-fix · sometimes · sticks

A reminder that replaces a question must not say less than the question did.
Check: src/main/notices.test.ts «one unread agent notice per workspace»

## 2026-12-24 · undo-to-here · 6→7
Class: blocks · sometimes · sticks

«Nothing changed» was worked out from what was left to do, and a file git had already taken away still counted as left. Before dropping the only copy of something, compare with how it was, and when that cannot be known, keep it.
Check: src/main/checkpoint.test.ts «a file git took away and could not write again is kept»

## 2026-12-24 · undo-to-here · 6→7
Class: blocks · sometimes · sticks

A snapshot without the ignored files reads as «they were not there» once the ignore rules change. What a snapshot leaves out has to be asked with the rules it was made with.
Check: src/main/checkpoint.test.ts «what git ignored in either moment is neither moved nor lost»

## 2026-12-24 · undo-to-here · 6→7
Class: should-fix · rare · sticks

Looking at whether a path is free followed the links on its way: `lstat` only spares the last step. Look at each one.
Check: src/main/checkpoint.test.ts «what git ignored in either moment is neither moved nor lost»

## 2026-12-24 · undo-to-here · 6→7
Class: should-fix · rare · sticks

Two things that must not overlap were each checked before a wait and done after it. Say it first, then check: one of the two always sees the other.
Check: src/main/checkpoint.test.ts «while the files move nobody speaks to the agent, and while someone does they do not move»

## 2026-12-24 · jira-projects · 6→7
Class: should-fix · sometimes · sticks
A filter was only ignored while nothing matched it, not ended: the next task of its kind turned it on again by itself. A choice that stops applying is cleared, not hidden behind a derived value.
Check: src/renderer/inbox/projects.test.tsx «the filters show the tasks of one project»

## 2026-12-24 · jira-projects · 6→7
Class: nit · rare · sticks
A criterion put a work's repo under the same «registered» condition as the choices, and the code rightly did not. Say the condition only on what has it.
Check: src/main/jira/place.test.ts «each task carries the project it goes to»

## 2026-12-24 · saved-asks · 6→7
Class: should-fix · always · sticks
The third time: a button that turns itself off after its press took the keyboard out of the panel, and Escape was heard by nobody. The test saved with Enter, which hides it. A test of a panel presses its buttons and then Escape.
Check: src/renderer/asks/asks.test.tsx «what is written is saved with a name»

## 2026-12-24 · saved-asks · 6→7
Class: should-fix · rare · sticks
A blank called `constructor` found the method every object has and the screen broke, each time it was picked. What the person names goes in a Map, never as a key of a plain object.
Check: src/renderer/asks/asks.test.tsx «a saved request asks for its blanks»

## 2026-12-24 · saved-asks · 6→7
Class: nit · rare · self-heals
The button was off with the agent stopped, but a panel already open went on working over a box that was off too. What turns a button off closes what it opened.
Check: src/renderer/asks/asks.test.tsx «a saved request fills the box»

## 2026-12-24 · saved-asks · 6→7
Class: nit · always · sticks
The change made false a sentence of the capability («`ui.json` is out: nothing is lost») and its contract did not say so. Search the capability for the file a change touches before writing its contract.
Check: none — a sentence of a spec has no test; the landing corrects it

## 2026-12-24 · add-automations · 6→7
Class: blocks · sometimes · sticks
Two requests due at the same time each read the works, added their own and wrote: one agent ran in a work Atril did not list. A list in a file is changed by one function that takes turns, never read and written by each caller.
Check: src/main/workspaces.test.ts «works opened at once are all kept»

## 2026-12-24 · add-automations · 6→7
Class: should-fix · sometimes · sticks
The trust file's temp name was one per process, so two folders at once broke each other's write. A temp name is unique per write, and our own writes take turns.
Check: src/main/workspaces.test.ts «works opened at once are all kept»

## 2026-12-24 · add-automations · 6→7
Class: should-fix · sometimes · sticks
A check said «all fine» with no forge connected: an empty list was read as a list with nothing in it. Ask what was looked at before telling what was found.
Check: src/main/automations-checks.test.ts «what a repo has to look at»

## 2026-12-24 · add-automations · 6→7
Class: should-fix · rare · sticks
The same check ignored that the listing was cut at its cap. A capped list is a part not read.
Check: src/main/automations-checks.test.ts «what a repo has to look at»

## 2026-12-24 · add-automations · 6→7
Class: should-fix · rare · sticks
A run cut by closing Atril was kept as failed and told to nobody: the path that repairs a state on load skipped what the normal path does.
Check: src/main/automations.test.ts «every run is kept and only news is told»

## 2026-12-24 · add-automations · 6→7
Class: nit · sometimes · sticks
A shared history of 200 dropped the only run of what runs once a week, which was what the next was compared with. A cap on a history keeps what somebody still reads.
Check: src/main/automations.test.ts «every run is kept and only news is told»

## 2026-12-24 · add-automations · 6→7
Class: nit · sometimes · sticks
A text said «stopped on» with the time of the last sign, which is another moment. The words say what the number measures.
Check: src/main/automations-checks.test.ts «what has been left halfway»

## 2026-12-24 · add-automations · 6→7
Class: nit · rare · sticks
Two runs of the same name in the same minute shared a branch. A name made from the time needs the grain of what can repeat.
Check: src/main/automations-start.test.ts «each automation reaches its check or its work»

## 2026-12-24 · add-automations · 6→7
Class: nit · rare · sticks
The form kept a project that no longer exists while its select showed another: what is shown and what is sent came from two places.
Check: src/renderer/automations/automations.test.tsx «an automation is made from a template and turned on»

## 2026-12-24 · open-anywhere · 6→7
Class: blocks · sometimes · sticks
Two requests were joined by where they would end, not by what they asked for, and a fork was given its upstream. Join by the thing asked; what only shares a place waits its turn.
Check: src/main/open-project.test.ts «clones at once do not mix»

## 2026-12-24 · open-anywhere · 6→7
Class: blocks · rare · sticks
A file read, changed and written by several at once lost one change, though each answered fine. Who changes a shared file does it in turn, inside the module that owns the file.
Check: src/main/open-project.test.ts «clones at once do not mix»

## 2026-12-24 · open-anywhere · 6→7
Class: should-fix · sometimes · sticks
The rule for what a person types was reused for what git already has, and refused it. A check at the door is not a parser: what is inside gets read, not judged.
Check: src/main/open-project.test.ts «a repo is cloned once and opened»

## 2026-12-24 · open-anywhere · 6→7
Class: should-fix · sometimes · sticks
A permission that kept only the last value refused the retry of something allowed before. What main handed out stays good while Atril is open.
Check: src/main/forge/guards.test.ts «only links and folders main handed out are accepted»

## 2026-12-24 · open-anywhere · 6→7
Class: should-fix · sometimes · sticks
An address was rewritten to one that only looks equal: `git@h:a/b` starts at the home, `ssh://h/a/b` at the root. Hand over what was given.
Check: src/main/open-project.test.ts «a repo is cloned once and opened»

## 2026-12-24 · open-anywhere · 6→7
Class: should-fix · rare · sticks
The disk's errors were not among the failures thought of, so they reached the window raw. One catch around the whole job, with the same answer as the rest.
Check: src/main/open-project.test.ts «a clone that fails leaves nothing behind»

## 2026-12-24 · open-anywhere · 6→7
Class: should-fix · rare · sticks
A path was put between quotes and called quoted. A command to paste escapes the quote too.
Check: src/main/open-project.test.ts «a clone that fails leaves nothing behind»

## 2026-12-24 · open-anywhere · 6→7
Class: nit · rare · sticks
A tool that does not run was read as its answer being no. Ask first whether it ran.
Check: src/main/open-project.test.ts «a clone that fails leaves nothing behind»

## 2026-12-24 · night-queue · 6→7
Class: should-fix · sometimes · sticks
The plan's use comes with a mark when it is kept from an earlier reading, and the line did not look at it: with the session expired it would have gone on all night with old numbers. Who spends with nobody looking asks how old a number is.
Check: src/main/line.test.ts «the line stops at the limit»

## 2026-12-24 · night-queue · 6→7
Class: should-fix · sometimes · sticks
A branch name that git refuses was taken when it was written and failed at its turn, hours later. What is left for later is checked with everything that can be checked now.
Check: src/main/line.test.ts «a task in line is kept only when it is whole»

## 2026-12-24 · night-queue · 6→7
Class: should-fix · always · sticks
The proof of «always in a worktree» only saw that something failed. The piece that joins two tested halves needs its own case, with what it passes on.
Check: src/main/automations-start.test.ts «each automation reaches its check or its work»

## 2026-12-24 · night-queue · 6→7
Class: should-fix · rare · sticks
The task to open was chosen before two waits and opened after them, though the person had taken it out. Choose after the last wait.
Check: src/main/line.test.ts «the next begins when the one before stops working»

## 2026-12-24 · night-queue · 6→7
Class: nit · rare · sticks
The same waits let a line that the person had just stopped say that it had stopped by itself.
Check: src/main/line.test.ts «the end of the line is told once»

## 2026-12-24 · night-queue · 6→7
Class: nit · always · sticks
A test matched the row's name and its button and skipped what was between them, the state. A pattern with `.*` names what it jumps over.
Check: src/renderer/automations/line.test.tsx «a task is left in line and the line started»

## 2026-12-25 · project-talk · 6→7
Class: should-fix · sometimes · sticks
A button that «opens the one there is» was only tried with one that was alive: a stopped one came back with a box that takes nothing.
Check: src/main/talk.test.ts «a talk opens once and can only read»

## 2026-12-25 · project-talk · 6→7
Class: should-fix · always · sticks
A criterion that lists what is left out needs one case per thing left out: the answers to a card had none.
Check: src/main/talk.test.ts «what was said becomes a request»

## 2026-12-25 · project-talk · 6→7
Class: nit · rare · sticks
A guess by shape (a slash and a word) where the reader already knew: mark it where it is read.
Check: src/main/talk.test.ts «what was said becomes a request»

## 2026-12-25 · project-talk · 6→7
Class: blocks · rare · sticks
«Can only read» is about every door: the built-in tools and the MCP servers were closed, the browser was not.
Check: src/main/talk.test.ts «a talk opens once and can only read»

## 2026-12-25 · project-talk · 6→7
Class: should-fix · sometimes · self-heals
The fix for the stopped talk was green in main and still failed in the app: the window called it stopped for two seconds more and the box took no focus. Drive the fix, not only its test.
Check: src/renderer/talk.test.tsx «a talk that was stopped opens ready to write in»

## 2026-12-25 · steady-tests · 6→7
Class: should-fix · always · sticks
A clock moved before the real event arrived passed for a folder gone quiet, so the limit of a second was no longer proved. With real events and a held clock, each step waits for its own event before the clock moves, and the limit is seen red at three times its value.
Check: src/main/status.test.ts «a burst of hook writes refreshes once» · src/main/activity.test.ts «a burst of activity writes refreshes once»

## 2026-12-25 · steady-tests · 6→7
Class: should-fix · sometimes · sticks
One turn of the event loop was too short to show two sweeps that overlap: it caught half. That two things do not overlap is seen in what the second one asks for first, not in how long the first one takes.
Check: src/main/cleanup.test.ts «sweeps queue one after another»

## 2026-12-25 · steady-tests · 5→6
Class: should-fix · always · sticks
Four waits looked for a command the pane never shows, gave up after 3 s without a word and their tests passed by luck. A wait that ends without what it waited for fails, and says what it last saw.
Check: test/wait.test.ts «until says what it last saw»

## 2026-12-25 · steady-tests · 5→6
Class: should-fix · rare · self-heals
A test waited for a state file to be there, and it is there from birth as idle: under load it read that one. A wait names the value it wants, not that there is one.
Check: src/main/activity.test.ts «stop quotes the last thing claude said»

## 2026-12-25 · chat-media · 6→7
Class: should-fix · always · self-heals
A limit set when lines were text cut the conversation to its last message once lines carried pictures. A change that makes the data heavier goes through the limits already there.
Check: src/main/media.test.ts «pictures do not leave a page short»

## 2026-12-25 · qa-list · 6→7
Class: should-fix · always · sticks
A test wrote by hand a state the app reads as another one, so the line it was for never ran and it passed. A case of «this one is let through» is seen red with the exception removed.
Check: src/main/qa-report.test.ts «a bug reaches the agent pane as one bracketed paste»

## 2026-12-25 · effort-bar · 6→7
Class: should-fix · always · sticks
Two waits held the same line, the few seconds after typing and the turn that ends later, and the test only met both at once: either could go. Two guards of one thing get a case each, where only that one holds.
Check: src/main/tune.test.ts «words sent around a change reach the agent»

## 2026-12-25 · effort-bar · 6→7
Class: should-fix · rare · self-heals
A test ended when the work left the list, and its history line, written a moment later, fell in the next test's folder. A test ends when everything it started has ended: it waits for the last thing told, not for the first one seen.
Check: src/main/cleanup.test.ts «works opened before the lock are locked at start»

## 2026-12-25 · while-away · 6→7
Class: should-fix · sometimes · sticks
A test that nothing had changed counted the groups of a list, and one row more in a group it already had went unseen. «Nothing changed» compares the whole answer with the one before, never how many parts it has.
Check: src/renderer/notices/back.test.tsx «a long absence is summed up on coming back»

## 2026-12-25 · while-away · 6→7
Class: blocks · rare · sticks
A recording that passed through Skills showed the real skills of the person recording, and one such video was already public. What gets published starts from empty folders by default, not from the ones of the computer that records.
Check: scripts/cdp-record.test.ts «launch starts a dev atril only inside the safe setup»

## 2026-12-25 · skills-room · 6→7
Class: should-fix · rare · sticks
A copy lost the line that closes its header when that line was indented: it read as one more line of the name above it. What a pattern rewrites ends before the mark that closes it, and the test writes the mark in every shape the reader takes.
Check: src/main/skills/trash.test.ts «a copy changes the name in the header and not one byte more»

## 2026-12-25 · skills-room · 6→7
Class: should-fix · rare · self-heals
A deletion and a copy that answered late closed or covered whatever detail was open by then. An answer acts on what asked for it: if that is no longer on screen it is told, and nothing else moves.
Check: src/renderer/skills/room.test.tsx «a copy answered after its detail closed is told, not opened over another»

## 2026-12-25 · open-anywhere · 6→7
Class: should-fix · rare · sticks
An address was checked for its host and its path, not for its user, and all three end in a command the person pastes in a shell. What goes into a command is checked as it is written there, whole.
Check: src/main/open-project.test.ts «only the address of a repo is cloned»

## 2026-12-25 · undo-to-here · 6→7
Class: should-fix · always · sticks
The file that moves the person's files was outside the mutation gate, which only looks at `src`, and what it promised about hooks, leftovers and undoing had no test. A script in `resources` that writes is mutated by hand before it lands.
Check: src/main/checkpoint-git.test.ts «none of the repo's hooks runs, going or coming back»

## 2026-12-25 · undo-to-here · 6→7
Class: should-fix · rare · sticks
Main joined the pieces of a program's answer byte by byte, so in a long diff an accent on the cut came out broken. A stream of text is decoded as a whole, never piece by piece.
Check: src/main/run.test.ts «a letter cut between two pieces of a long answer arrives whole»

## 2026-12-25 · add-automations · 6→7
Class: should-fix · always · sticks
A template promised «yesterday» and «this week» and ran on Monday morning, so nobody ever looked at Friday nor at the week before. The span a scheduled request asks for is counted back from the hour it runs.
Check: none — words in a template; reviewer judgment

## 2026-12-25 · add-automations · 6→7
Class: should-fix · sometimes · sticks
An event started a request without saying which MR it was, and a second one of the same project found the automation running and was lost without a word. What sets something off goes with it, and events wait their turn.
Check: src/main/automations.test.ts «an event runs those of its project»

## 2026-12-25 · add-automations · 6→7
Class: nit · rare · sticks
An action made of two steps kept the first and then said no to the second, so Cancel looked like it threw away what was already saved. What can refuse is asked before anything is kept.
Check: src/main/automations.test.ts «one can be tried as it is kept»

## 2026-12-25 · openbot-bots · 6→7
Class: blocks · sometimes · sticks
The stand-in for a program answered something easier than what its document says (404 for 403), so the code was right against the stand-in and wrong against the program. Each refusal of a stand-in is copied from the document, and one failing item never empties the whole list.
Check: src/main/bots.test.ts «one that lets nobody in any more leaves the others»

## 2026-12-25 · openbot-bots · 6→7
Class: should-fix · sometimes · sticks
A list read in parts was compared whole with the last one, so a part that could not be read looked like a change and spent somebody's plan. What is new is asked line by line, and what could not be seen is neither new nor gone.
Check: src/main/automations.test.ts «a bot is woken only by news»

## 2026-12-25 · openbot-bots · 6→7
Class: should-fix · sometimes · sticks
Every way of ending was told with the words of the one that ended well but empty. The words of an end come from one place, for the window and for the notice.
Check: src/main/bots.test.ts «what a check found goes as data, and its answer is told»

## 2026-12-25 · openbot-bots · 6→7
Class: should-fix · sometimes · sticks
A screen that picks by itself what to show picked again after each answer and took the person elsewhere. What was picked for them stays until they pick.
Check: src/renderer/bots/bots.test.tsx «what a bot asks is answered»

## 2026-12-25 · question-box · 6→7
Class: blocks · sometimes · sticks
A comparator that changed what it showed on focus made Tab choose: going to «Elegir esta» passed over every option, and it sent the last one. Focus is a place, not a choice: only a press changes what will be sent.
Check: src/renderer/components/questionbox.test.tsx «options with something to see are compared»

## 2026-12-25 · question-box · 6→7
Class: blocks · rare · sticks
A box that empties itself when the answer lands also emptied what had been typed meanwhile, now that landing takes seconds. What clears a field takes away what was sent, not what is there.
Check: src/renderer/components/questionbox.test.tsx «what is written answers the question»

## 2026-12-25 · question-box · 6→7
Class: should-fix · sometimes · sticks
Guarding one kind of prompt left the same Enter live over two others: a permission, where it says yes, and a question of several answers. A guard against writing over a prompt is asked of every kind of prompt and every way in (the box, the Mac's notice).
Check: src/main/status-free-text.test.ts «a message takes the place of a permission and of a question of several answers»

## 2026-12-25 · question-box · 6→7
Class: should-fix · rare · sticks
The error of an answer outlived its question, and its button sent the old words as the next one's answer. An error with a button belongs to what it was about, and goes with it.
Check: src/renderer/components/questionbox.test.tsx «what is written answers the question»

## 2026-12-25 · question-box · 6→7
Class: should-fix · sometimes · sticks
Two criteria gave the same box two heights in a short window, and the more specific rule won without either saying so. When a rule moves to a new selector, the criteria that share its element are read together.
Check: src/renderer/quickreplies.test.ts «in a short window the terminal gives way to the card»

## 2026-12-25 · question-box · 6→7
Class: nit · sometimes · sticks
An error drawn between two parts joined by CSS parted them. What comes and goes is drawn outside the join.
Check: src/renderer/components/questionbox.test.tsx «what is written answers the question»

## 2026-12-25 · question-box · 6→7
Class: should-fix · always · sticks
The example of an option was dark on dark in the light theme: a text put on the terminal's background with the page's ink. Found only in the photo of the light theme.
Check: src/renderer/quickreplies.test.ts «the question card reads in every theme»

## 2026-12-25 · scroll-crash · 6→7
Class: blocks · always · sticks
An effect written as one expression returned what `scrollIntoView` answers, a promise in the Chromium Atril ships, and React called it as clean-up: the window went down when a close was cancelled. jsdom has no `scrollIntoView`, so no test saw it. A browser call that jsdom lacks is given in `test/setup.ts` as the browser answers it.
Check: src/renderer/closework.test.ts «closing a live agent asks first»

## 2026-12-25 · settings-menu · 6→7
Class: should-fix · always · sticks
A walk over the screens asked each header to contain its sentence, and for the one that must have none it asked for the empty text, which everything contains. What must not be there is asked as null.
Check: src/renderer/screens.test.ts «every screen uses the shared header»

## 2026-12-25 · settings-menu · 6→7
Class: nit · rare · sticks
What a move of the tutorial does was not done when it opened straight on a step. What follows a state is done also for the first one.
Check: src/renderer/tutorial.test.ts «the first step has none before it, and one opened on is told too»

## 2026-12-25 · settings-menu · 6→7
Class: should-fix · rare · sticks
A dialog drawn outside the provider of the navigation got its default, which does nothing: its button to open Settings was dead, and its test gave it a provider of its own. A button that crosses screens is tested from the whole window.
Check: src/renderer/settings/menu.test.tsx «what is asked for from outside opens its section»

## 2026-12-25 · fold-sidebar · 6→7
Class: should-fix · rare · sticks
Hiding a place also hides the only spot where an error was told: the damaged list of works lived in the sidebar. Before hiding something, list what is only said there.
Check: src/renderer/foldside.test.ts «what needs the sidebar brings it back»

## 2026-12-25 · fold-sidebar · 6→7
Class: should-fix · sometimes · self-heals
A criterion amended for one way of being away (hidden) dropped what it said for the other (focus mode): the question of closing a work was not seen until focus ended.
Check: src/renderer/foldside.test.ts «what needs the sidebar brings it back»

## 2026-12-25 · fold-sidebar · 6→7
Class: nit · always · sticks
A simulated event told its listeners over the live list, and a listener that takes itself off and on again made the test run for ever. A simulated event tells a copy, as the browser does; and a DOM element never goes in `toEqual`, whose failure prints it whole.
Check: src/renderer/foldside.test.ts «the sidebar hides and stays hidden»

## 2026-12-25 · question-box · 6→7
Class: should-fix · always · sticks
The drawing of an option was read out as part of its button's name, box lines and all. What illustrates a button describes it, with `aria-describedby`, and never names it.
Check: src/renderer/components/questionbox.test.tsx «options with something to see are compared»

## 2026-12-25 · question-box · 6→7
Class: nit · rare · sticks
A tab in what an option shows counted as one column and moved everything after it. Text that is laid out by columns has its tabs opened first.
Check: src/renderer/components/wireframe.test.ts «a preview comes out of its fence»

## 2026-12-25 · settings-menu · 6→7
Class: nit · always · self-heals
Each row of the index grew when its state was read, so the row pressed moved under the pointer; and the hover wore the colour of the chosen one. Both only seen in the video. What arrives late has its place kept.
Check: src/renderer/settings/menu.test.tsx «the index is beside the section, or a row over it in a narrow window»

## 2026-12-25 · settings-menu · 6→7
Class: nit · always · self-heals
Props marked optional «just in case» that every caller gave, and two names for one section with code between them: a third of the survivors. What is always given is required, and one thing has one name.
Check: scripts/mutate.mjs

## 2026-12-25 · board · 6→7
Class: should-fix · sometimes · sticks
«Start» left the board when the start had to ask first (a branch that exists, a project not known). The promise was kept by one caller and lost in the dialog it opens: a rule about where the person ends must reach every way in and out.
Check: src/renderer/board/board.test.tsx «a start that asks first stays on the board too»

## 2026-12-25 · board · 6→7
Class: should-fix · sometimes · sticks
A drop went on while another step was still running, so the agent got its report twice. A disabled button guards the button, not the action: a second way in needs the guard inside the action.
Check: src/renderer/board/board.test.tsx «one step at a time»

## 2026-12-25 · board · 6→7
Class: should-fix · rare · sticks
A merge that ended late wrote over what had changed meanwhile: another merge, or the project chosen. State kept above a screen is changed from what it is at that moment, never from what a slow call saw when it began.
Check: src/renderer/board/board.test.tsx «a merge asks the forge again and keeps the project chosen meanwhile»

## 2026-12-25 · board · 6→7
Class: should-fix · always · self-heals
Each work was read twice on opening: once with a made-up state, once with the real one. A hook that begins empty makes a first change that is none: what the window already holds is passed down, not asked for again.
Check: src/renderer/board/board.test.tsx «a work is read once though its agent is known late»

## 2026-12-25 · board · 6→7
Class: should-fix · always · sticks
«Tablero» was not in the palette, though the user map said so. A new screen is also a line in the palette.
Check: src/renderer/palette/palette.test.ts «the palette filters by every word»

## 2026-12-25 · board · 6→7
Class: should-fix · sometimes · self-heals
«Merge…» judged by the list of five minutes ago: a request just opened was said not to exist. Before saying that something cannot be done, look again.
Check: src/renderer/board/board.test.tsx «a merge asks the forge again and keeps the project chosen meanwhile»

## 2026-12-25 · board · 6→7
Class: nit · rare · self-heals
A start that broke lost its «Try again» on the card. Two shapes for the same failure lose a field at the border: map it by hand.
Check: src/renderer/board/board.test.tsx «a start that breaks can be tried again from its card»

## 2026-12-25 · add-automations · 6→7
Class: should-fix · always · self-heals
The first mutation run came after everything else and left 380 survivors in one go, most of them on guards nobody needed. Run it as each box closes: a survivor on fresh code is a line to delete, on old code it is an afternoon.
Check: scripts/mutate.mjs

## 2026-12-25 · openbot-bots · 6→7
Class: blocks · sometimes · sticks
A dialog lived inside the row of a list that is read again every few seconds, so one failed read closed it with what the person had typed. A form that is open lives above the data it came from.
Check: src/renderer/bots/edit.test.tsx «what cannot be read or saved is said»

## 2026-12-25 · openbot-bots · 6→7
Class: should-fix · rare · sticks
A save skipped the part it could not read and still said yes. A save that leaves something out says so, or does not close.
Check: src/renderer/bots/edit.test.tsx «what cannot be read or saved is said»

## 2026-12-25 · openbot-bots · 6→7
Class: nit · sometimes · sticks
What was sent was worked out against the newest data and not against what the person saw, so untouched fields undid somebody else's change. An edit is the difference with what the form opened with.
Check: src/renderer/bots/edit.test.tsx «a bot gets its name»

## 2026-12-26 · mr-talk · 6→7
Class: blocks · sometimes · sticks
What a person typed and a machine wrote over is kept apart from the box: asked twice, the box already holds the machine's words. Every «write over» is tested twice in a row.
Check: src/renderer/mr/talk.test.ts «a thread is answered with the ai and sent by the person»

## 2026-12-26 · mr-talk · 6→7
Class: blocks · always · sticks
A `Proof:` written before its test keeps the name the test did not get.
Check: src/main/rules.test.ts «every proof names a test that exists»

## 2026-12-26 · mr-talk · 6→7
Class: should-fix · rare · sticks
A box that is busy still receives from elsewhere: when the answer comes, what was added meanwhile stays.
Check: src/renderer/mr/talk.test.ts «a comment is written at the end»

## 2026-12-26 · mr-talk · 6→7
Class: should-fix · sometimes · sticks
What the person has just posted shows, whatever filter is on and whether or not the rest was read.
Check: src/renderer/mr/talk.test.ts «a comment shows whatever was filtered or not read»

## 2026-12-26 · mr-talk · 6→7
Class: should-fix · rare · sticks
Other people's words between quotes lose their own quote marks first, or they step out of them.
Check: src/main/forge/fixci.test.ts «a thread is handed to the agent once»

## 2026-12-26 · mr-manager · 6→7
Class: blocks · rare · self-heals
An extra read hung on a listing can break the listing: what only adds a number catches everything, a body that is not JSON included.
Check: src/main/forge/waiting.test.ts «the threads that wait are counted once per change»

## 2026-12-26 · mr-manager · 6→7
Class: should-fix · sometimes · sticks
«With no score» is a fact about the score, not one state among five: the failed ones have none either. The test had been written from the code.
Check: src/renderer/mr/manager.test.ts «the ones with no score are scored at once»

## 2026-12-26 · mr-manager · 6→7
Class: nit · always · sticks
Changing a text on screen, look for it in every criterion of the spec, not only in the ones the change names.
Check: none — the specs quote texts of earlier dates on purpose

## 2026-12-25 · themes · 6→7
Class: should-fix · sometimes · sticks
An element that redefines a token for itself also changes what is drawn outside it: its focus ring took the card's colour on the window's ground.
Check: src/renderer/themes.test.ts «the focus on a card is drawn in the colour of the window»

## 2026-12-25 · themes · 6→7
Class: nit · always · sticks
A button's colour lives in its ground, its text and its border: moving two of the three to a new token leaves a frame of the old one.
Check: src/renderer/themes.test.ts «the main button wears the theme»

## 2026-12-25 · themes · 6→7
Class: nit · rare · sticks
A new value of a stored choice needs a test on the real file: the window's double keeps anything it is given.
Check: src/main/ui.test.ts «keeps the palette and reads an unknown one as the original»

## 2026-12-25 · themes · 6→7
Class: should-fix · rare · self-heals
A state changed in memory before it is written is seen by whoever reads meanwhile: a run read as finished still refused to run. Reading waits for the queue of writes.
Check: src/main/automations.test.ts «what is read is already kept»

## 2026-12-26 · bot-faces · 6→7
Class: nit · always · sticks
A group where one is chosen is made of native radios: `role="radio"` on a button promises arrows that nobody wrote.
Check: src/renderer/bots/edit.test.tsx «a bot gets its face»

## 2026-12-26 · bot-faces · 6→7
Class: nit · always · sticks
A screen that changes takes its line of the user map with it.
Check: none — no test reads what a screen offers against the map

## 2026-12-26 · themes · gates
Class: nit · rare · self-heals
A test that counts real milliseconds goes red on a busy Mac: 30 ms went by before the second reading. A limit is tested with its own clock.
Check: test/wait.test.ts «until says what it last saw»

## 2026-12-26 · devices-ready · 6→7
Class: should-fix · sometimes · sticks
Dropping a requirement drops what it was checking on the side: the tool nobody needed was also the only proof that Xcode was there. Before removing a check, ask what else it was catching.
Check: src/main/qa.test.ts «every launch problem comes with its fix»

## 2026-12-26 · devices-ready · 6→7
Class: should-fix · always · sticks
A tool that becomes optional is named in more than one criterion: look for its name in the whole spec before writing the change.
Check: none — a reading; the cold review asks it

## 2026-12-26 · devices-ready · 6→7
Class: nit · rare · sticks
A list filtered in one place and whole in another gives two answers to «which one is first»: one function filters for both.
Check: src/main/qa.test.ts «every launch problem comes with its fix»

## 2026-12-26 · chat-seen · 6→7
Class: should-fix · sometimes · sticks
A new background under what was already there: its focus ring and its grey texts were measured on the old one, and the ring was the colour of the bubble. Changing a background is changing the contrast of everything inside.
Check: src/renderer/chat/seen.test.tsx «who speaks and when is seen»

## 2026-12-26 · chat-seen · 6→7
Class: should-fix · sometimes · sticks
A rule for «all the rows with a border» listed them by hand and one was missing. The drive had no run of tests in its conversation, so nobody saw it.
Check: src/renderer/chat/seen.test.tsx «who speaks and when is seen»

## 2026-12-26 · chat-seen · 6→7
Class: nit · rare · sticks
What is put between two messages by its place and what is put by its time (a day, a card) meet in the same gap: the order has to be told by the time of both.
Check: src/renderer/chat/seen.test.tsx «who speaks and when is seen»

## 2026-12-26 · code-asks · 6→7
Class: blocks · rare · sticks
While a message was on its way its buttons were disabled, but not the key that does the same as one of them. What cannot be pressed cannot be typed either.
Check: src/renderer/code/asks.test.tsx «a request goes to the agent with its lines»

## 2026-12-26 · code-asks · 6→7
Class: should-fix · sometimes · sticks
A box drawn inside a list keyed by line numbers was made anew when a line went in above it. The contract named the risk («the file is written again under an open box») and the test that caught it was not written.
Check: src/renderer/code/asks.test.tsx «the code written again leaves the person writing»

## 2026-12-26 · code-asks · 6→7
Class: should-fix · always · sticks
Each button that takes away what it is in needs to say where the focus goes; it was thought of for the box and not for the kept ones.
Check: src/renderer/code/asks.test.tsx «several requests go together»

## 2026-12-26 · code-asks · 6→7
Class: should-fix · sometimes · sticks
A text format read with only the shape Atril writes: people write the same format with its other shapes (a fence with its language, an empty one).
Check: src/renderer/code/asks.test.tsx «a request goes to the agent with its lines»

## 2026-12-26 · chat-files · 6→7
Class: blocks · always · sticks
A test that changes the environment deleted the value instead of putting back the one it found, and the next test in its file needed it.
Check: src/main/agent.test.ts «claude keeps the person's own skills»

## 2026-12-26 · chat-files · 6→7
Class: should-fix · sometimes · sticks
What was in the box became kept by work, and with it a reason that until then went by itself when the box was made again. On moving a state to live longer, each thing in it needs its own end written down.
Check: src/renderer/given.test.tsx «why it did not go is kept for a message, and not for an answer»

## 2026-12-26 · chat-files · 6→7
Class: should-fix · rare · sticks
What was sent was looked for by the object, and the object is replaced when its picture arrives: things in a store are looked for by their id.
Check: src/renderer/given.test.tsx «the message says where its files are»

## 2026-12-26 · chat-files · 6→7
Class: should-fix · always · sticks
An amended criterion kept the proof of the old one, which knew nothing of the new clauses.
Check: src/renderer/look.test.ts «the message box holds its tools and a round send button»

## 2026-12-26 · chat-at · 6→7
Class: should-fix · sometimes · sticks
A list that opens many times kept the mark of the time before, and Enter chose what nobody had marked. What opens again starts again: its state is put back on opening, not on each way of closing it.
Check: src/renderer/mention.test.tsx «what is chosen is written in its place»

## 2026-12-26 · chat-at · 6→7
Class: should-fix · sometimes · sticks
`\s` was used for «a space», and a line break is one too.
Check: src/renderer/mention.test.tsx «what is chosen is written in its place»

## 2026-12-26 · chat-again · 6→7
Class: should-fix · sometimes · sticks
Whether a selection was inside an element was asked of its two ends, and three clicks on a last paragraph end it at the start of the next element, with none of its words. Ask what words are outside, not where the ends are.
Check: src/renderer/chat/again.test.tsx «an answer is quoted in the message box»

## 2026-12-26 · chat-again · 6→7
Class: nit · sometimes · sticks
`trim()` on selected code took the indentation of its first line.
Check: src/renderer/chat/again.test.tsx «an answer is quoted in the message box»

## 2026-12-26 · chat-again · 6→7
Class: nit · rare · sticks
A second writer of the draft trimmed what the first compares by its exact start.
Check: src/renderer/chat/again.test.tsx «an answer is quoted in the message box»

## 2026-12-26 · get-openbot · 6→7
Class: should-fix · sometimes · sticks
One handler served two buttons and guessed from the disk which had been pressed, so «Open» could download. What the person pressed is known where they press it: pass it, do not work it out again.
Check: src/main/bots.test.ts «openbot is opened, or its download»

## 2026-12-26 · mr-lines · 6→7
Class: blocks · rare · sticks
A place kept as an index outlives the list it was taken from: read again, it points at something else or at nothing. Keep the thing itself, and it is gone when its list is.
Check: src/renderer/mr/lines.test.ts «code read again lets go of the line and keeps the words»

## 2026-12-26 · mr-lines · 6→7
Class: blocks · rare · sticks
The terminal's safe way in cleaned the text only on one of its two roads. What makes an input safe goes at the door, before the roads part.
Check: src/main/forge/onlines.test.ts «nothing in the code acts on the terminal»

## 2026-12-26 · mr-lines · 6→7
Class: should-fix · rare · sticks
Git writes a file's name in its own way when it has spaces, accents or quotes; a parser proved only with plain names loses those files in silence.
Check: src/main/forge/page.test.ts «a diff parses into files with both line numbers»

## 2026-12-26 · mr-apply · 6→7
Class: blocks · sometimes · sticks
«Already there» was compared line by line with what goes out, so a change that adds lines was never there and could be written twice. An action that can be pressed again needs a test that presses it again on its own result.
Check: src/preload/suggestion.test.ts «a change that is already in the code is seen»

## 2026-12-26 · mr-apply · 6→7
Class: should-fix · rare · sticks
The window sent which comment, not what it said, and somebody can edit it in between. What a person confirms travels with the yes.
Check: src/main/forge/apply.test.ts «a change that no longer fits is not applied»

## 2026-12-26 · mr-apply · 6→7
Class: should-fix · sometimes · sticks
Lines were compared with their Windows line end on one side only, and cut without it on the other. Bytes are tested with that ending, with no last line break and with the mark at the start.
Check: src/main/forge/apply.test.ts «lines are replaced and nothing else»

## 2026-12-26 · mr-apply · 6→7
Class: should-fix · rare · sticks
«Without force» stops a branch that went on, not one that went back. The tip is read right before it is moved.
Check: src/main/forge/apply.test.ts «a change that no longer fits is not applied»

## 2026-12-26 · mr-apply · 6→7
Class: should-fix · rare · sticks
A list filtered by the states that are drawn lost the one that takes an approval back, and one page passed for all of them.
Check: src/main/forge/page.test.ts «the page says whether you approved it»

## 2026-12-26 · mr-branches · 6→7
Class: blocks · rare · sticks
What fails is undone only if it was ours: an unfinished merge can show no change at all, and undoing after our own failure threw it away. Look for it before starting, not after failing.
Check: src/main/forge/branches.test.ts «main is brought in once and only when it can»

## 2026-12-26 · mr-branches · 6→7
Class: should-fix · rare · sticks
A command that failed was read by its empty output, and empty meant clean. The code is read before the words.
Check: src/main/forge/branches.test.ts «a branch that cannot be compared»

## 2026-12-26 · mr-branches · 6→7
Class: should-fix · sometimes · sticks
What a card knew and watched for died with it when another page took its place. What must outlive a view lives above it.
Check: src/renderer/mr/branches.test.ts «a branch is brought up to date»

## 2026-12-26 · mr-branches · 6→7
Class: should-fix · sometimes · sticks
Two addresses of one place were compared as text: a port, an alias of ssh, a second door. A place is compared once it has been resolved.
Check: src/main/forge/branches.test.ts «where each branch stands»

## 2026-12-26 · mr-create · 6→7
Class: blocks · sometimes · sticks
What was picked while an answer was on its way was lost: the answer was joined to the state as it was at the press. What comes later is joined to what there is when it comes.
Check: src/renderer/mr/create.test.ts «reviewers are added and taken off»

## 2026-12-26 · mr-create · 6→7
Class: should-fix · always · sticks
A test that reads what reached the other side does not tell a forced push of whatever is there from the push of the commit that was read. A promise not to do something needs the case where doing it would show.
Check: src/main/forge/newmr.test.ts «an mr is created once»

## 2026-12-26 · mr-create · 6→7
Class: should-fix · rare · sticks
A template of the repo that is a link could bring a file of the Mac into a text that is sent to the forge. What a repo names is read only once its real path is inside it.
Check: src/main/forge/newmr.test.ts «what a new mr starts with»

## 2026-12-26 · mr-create · 6→7
Class: should-fix · rare · sticks
Only a «no» is a refusal: a 504 after creating says as little as silence, and has to be looked at again before it is told as a failure.
Check: src/main/forge/newmr.test.ts «what stops a new mr»

## 2026-12-26 · mr-checks · 6→7
Class: blocks · always · sticks
Three tests passed and the run was red: a rejected promise made before its use counts as unhandled. A double that fails is made in the call (`mockImplementationOnce`), and a run is judged by its exit code, never by «passed».
Check: src/renderer/mr/checks.test.ts «the commits and the checks have their tabs»

## 2026-12-26 · mr-checks · 6→7
Class: should-fix · rare · sticks
A full page is not proof of another one, and one odd row must not take the whole list down. Each list from a forge is tried full to the brim and with its nullable fields null.
Check: src/main/forge/checks.test.ts «the checks of an mr come with what failed on top»

## 2026-12-26 · mr-checks · 6→7
Class: nit · rare · sticks
What is read again «while it waits» needs to know who it waits for: what waits for a person never ends by itself.
Check: src/main/forge/checks.test.ts «the checks of an mr come with what failed on top»

## 2026-12-26 · mr-apply · 6→7
Class: should-fix · sometimes · sticks
Two texts were compared after taking one line break off each, and a change that ends in an empty line lost it on one side only: GitLab's changes of that kind would have been refused as stale. A surviving mutant led to it. Compare with the forms the other side may take, not with both sides trimmed.
Check: src/main/forge/apply.test.ts «a proposed change is applied once»

## 2026-12-26 · mr-branches · 6→7
Class: nit · sometimes · sticks
A mutant stayed alive in the report after its test could see it: the mutation tool keeps the results of tests whose own text has not changed, and what had changed was the double they share. After changing a double, delete `.mutation/stryker-incremental.json` before running it.
Check: none — the tool cannot tell which tests a shared double serves

## 2026-12-26 · mr-checks · 6→7
Class: should-fix · often · sticks
The recorder gave every frame at least 0.04 s, so a page with a spinner (sixty frames a second) was filmed about 2.4
times slower than it ran, in a video that says it has its real timing; its test held the floor as right. A floor on each part of a sum changes the sum:
join the parts that are too small, do not stretch them.
Check: scripts/cdp-record.test.ts «frames»

## 2026-12-26 · code-asks · 6→7
Class: should-fix · rare · sticks
A request that only moved with its code was taken for one that had gone, and the focus went to it with nobody asking: what is the same thing in a list is told by its id, never by its object, which changes with any of its fields.
Check: src/renderer/code/asks.test.tsx «the code written again leaves the person writing»

## 2026-12-26 · devices-ready · 6→7
Class: should-fix · rare · self-heals
A launch that asks the system several things can take long on a busy Mac, and a button that only turns grey looks broken: say what is being waited for, and give a limit to whatever the launch can do without.
Check: src/renderer/qa-screen.test.ts «the button says that the QA is starting»

## 2026-12-26 · chat-live · 6→7
Class: blocks · sometimes · sticks
Which tab is in front was taken from the order of a list, and the double was made with that same belief: with two tabs a password could go to the one behind. An order that decides where something is written is measured in the real program, with more than one.
Check: src/main/qa-live.test.ts «the screen under test is seen on the three platforms»

## 2026-12-26 · chat-live · 6→7
Class: should-fix · sometimes · sticks
A folder that keeps what the person signs into was removed only by one button. What keeps a session is removed by every way in which its owner can end.
Check: src/main/qa-live.test.ts «what the person signed into goes with the qa»

## 2026-12-26 · chat-live · 6→7
Class: should-fix · sometimes · sticks
«Busy» threw away what the person did meanwhile, without a word. On something that takes its time, what is done next waits its turn.
Check: src/renderer/chat/live.test.tsx «the person takes the device and gives it back»

## 2026-12-26 · chat-three · 6→7
Class: should-fix · always · sticks
The phone's tool had never been able to save a capture where the prompt asked: only the doubles had been tried, and they write anywhere. A path given to another's tool is tried once on the real one.
Check: src/main/qa.test.ts «a qa on several devices has the tools and the device of each»

## 2026-12-26 · chat-three · 6→7
Class: should-fix · sometimes · sticks
A placeholder said where the text would go, and went away with the first letter. What tells the target of an action is seen while the action can be done.
Check: src/renderer/chat/live.test.tsx «the three devices are seen side by side and used one at a time»

## 2026-12-26 · chat-three · 6→7
Class: should-fix · rare · sticks
Several lists were joined into one to look for a culprit, and one that was not in the way came out. What was decided list by list is explained list by list.
Check: src/main/qa.test.ts «a qa that lacks one of its devices starts nothing and keeps none»

## 2026-12-26 · mr-events · 6→7
Class: nit · rare · sticks
A parameter that defaults to «no» is lost in silence when its one caller stops passing it: the call that turns a feature on goes where a test can see its arguments, not in the wiring of `index.ts`.
Check: src/main/forge/talk.test.ts «the channels of a thread take only what they expect»

## 2026-12-26 · mr-events · 6→7
Class: should-fix · sometimes · sticks
A text written in the contract and changed while building stays different in the two, and the test follows the code: when a sentence of the screen changes, the criterion changes in the same commit.
Check: none — the words of a criterion are read by the cold reviewer

## 2026-12-26 · mr-reactions · 6→7
Class: should-fix · sometimes · sticks
A button that takes itself away takes the focus with it, and the next Escape is read by whatever is behind: whoever removes what was pressed says where the focus goes.
Check: src/renderer/mr/reactions.test.tsx «a comment is answered with a reaction»

## 2026-12-26 · mr-reactions · 6→7
Class: should-fix · rare · sticks
A menu that listens for its keys loses them when a press on its own edge leaves the focus outside: the menu itself takes the focus (`tabIndex={-1}`).
Check: src/renderer/mr/reactions.test.tsx «escape closes the reactions and not the mr»

## 2026-12-26 · mr-reactions · 6→7
Class: should-fix · rare · self-heals
«Being sent» kept in what is drawn is forgotten when a tab draws it again: what must not be sent twice is remembered where it is sent from.
Check: src/renderer/mr/reactions.test.tsx «a comment sends one reaction at a time, whatever the tab»

## 2026-12-26 · chat-proof · 6→7
Class: should-fix · sometimes · sticks
Two pictures are of the same screen only if the same device took them, and a name that does not say it is not proof: where it was taken is kept beside it, and in doubt there is no pair.
Check: src/main/qa-before.test.ts «no pair is of two devices nor of two criteria»

## 2026-12-26 · chat-proof · 6→7
Class: should-fix · sometimes · sticks
What a result decides to unfold, the next result folds in the reader's face: an answer that comes while something is open leaves it open, and leaves the focus on what was pressed.
Check: src/renderer/qa/compare.test.tsx «one test is tried again by itself»

## 2026-12-26 · chat-proof · 6→7
Class: should-fix · rare · sticks
A folder that several share is not a record of any of them: a file with my name may be from another since it was asked to write there, and only the dates tell.
Check: src/main/qa-before.test.ts «no pair is of two devices nor of two criteria»

## 2026-12-26 · chat-proof · 6→7
Class: nit · sometimes · sticks
A picture given a width and a height of another is drawn out of shape: `object-fit` goes with every fixed box.
Check: none — why: it is only seen, in the real app

## 2026-12-26 · chat-links · 6→7
Class: should-fix · rare · sticks
Two addresses of one thing may be written differently: they are compared as their owner compares them, and what is used from then on is the one the lists know.
Check: src/main/links.test.ts «each address says what it is without asking anybody»

## 2026-12-26 · chat-links · 6→7
Class: nit · sometimes · self-heals
What is drawn from two lists is asked again when either is read, not only the one that was in mind.
Check: src/renderer/chat/links.test.tsx «a message shows what its links are»

## 2026-12-26 · chat-links · 6→7
Class: nit · rare · sticks
A component tried only with a hand-made context says nothing of who gives it: one case goes through the App.
Check: src/renderer/chat/links.test.tsx «a message shows what its links are»

## 2026-12-26 · chat-out · 6→7
Class: blocks · sometimes · sticks

A retry kept the closure of the first press, with the words of then. What a retry sends is read when it is pressed.
Check: src/renderer/chat/out.test.tsx «what is being posted is posted once, with the words on screen»

## 2026-12-26 · chat-out · 6→7
Class: blocks · sometimes · sticks

«Sending» lived in the component, so closing it or leaving the work forgot that something was on its way out and let it be sent twice. What cannot be taken back is remembered outside of what is drawn.
Check: src/renderer/chat/out.test.tsx «what is being posted is posted once, with the words on screen»

## 2026-12-26 · chat-out · 6→7
Class: blocks · rare · sticks

Two presses were taken for one by the work alone, and the second message was said to be posted without being sent. What makes two requests the same is everything they carry; the test pressed twice with the same words and could not see it.
Check: src/main/flow/comment.test.ts «a message becomes a comment of the work's task»

## 2026-12-26 · chat-out · 6→7
Class: should-fix · rare · sticks

A line-by-line reading of Markdown took any line with three quotes for the edge of a block. A reading that is not a parser needs the lines that look like the mark and are not.
Check: src/main/flow/comment.test.ts «a message becomes a comment of the work's task»

## 2026-12-26 · chat-find · 6→7
Class: blocks · rare · sticks

What was read of a conversation stays in memory when it can no longer be read, but it is not drawn: looking for a message on screen went by the memory and took the window down. What is on screen is asked of what decides what is drawn.
Check: src/renderer/chat/find.test.tsx «what is kept is found again, also without its conversation»

## 2026-12-26 · chat-find · 6→7
Class: should-fix · sometimes · sticks

A line that tells how one press ended, in the same place as the state of the search, covered every state after it. What is told of an action ends with the next one.
Check: src/renderer/chat/find.test.tsx «what is kept is found again, also without its conversation»

## 2026-12-26 · chat-find · 6→7
Class: should-fix · sometimes · sticks

A helper that takes the files out of the person's words was used on the agent's too, where a list of files is the answer itself. A rule about one speaker is applied by who speaks.
Check: src/main/chat-find.test.ts «the words are found in the whole conversation»

## 2026-12-26 · chat-find · 6→7
Class: nit · rare · sticks

Taking accents off by keeping the first piece of each letter also cut Korean and Japanese. Only the marks that are accents are taken out.
Check: src/main/chat-find.test.ts «the words are found in the whole conversation»

## 2026-12-26 · chat-find · 6→7
Class: should-fix · always · sticks

Going back 5,000 messages took 48 s because every page was drawn as it came. Nothing in the tests said so: it was seen by trying it with a long conversation. What asks for many pages gathers them and draws once.
Check: src/renderer/chat/find.test.tsx «it goes to a message however far back it is»

## 2026-12-26 · chat-next · 6→7
Class: should-fix · sometimes · self-heals

The contract took for granted that a question leaves a stretch of tools as the last message; main drops that tool, so it does not. What the agent waits for is asked to who knows it, not guessed from the messages.
Check: src/renderer/chat/next.test.tsx «a turn that ends offers what is usually answered»

## 2026-12-26 · chat-next · 6→7
Class: should-fix · rare · sticks

«Sent and not yet seen» was read as «on its way», and some texts are never seen. A list that something else has to empty is not a state: compare the dates.
Check: src/renderer/chat/next.test.tsx «a suggestion is written and not sent»

## 2026-12-26 · chat-next · 6→7
Class: should-fix · always · sticks

A criterion's list of conditions had a case for each but one. The cases are counted against the sentence, condition by condition.
Check: src/renderer/chat/next.test.tsx «a turn that ends offers what is usually answered»

## 2026-12-26 · chat-next · 6→7
Class: nit · rare · self-heals
Accepted: at most a suggestion is missing, and loading the page before brings it

The last turn is cut from what is loaded, and its start may not be.
Check: none — accepted

## 2026-12-26 · english-names · 6→7
Class: should-fix · always · sticks

A guard that reads code with regular expressions lost the pairing at a nested backtick or a `/*` inside a string, and was blind to 869 lines while green. Read code with the language's own parser, and prove the guard with planted cases.

Check: src/main/rules.test.ts «a planted spanish name is seen»

## 2026-12-26 · english-names · 6→7
Class: should-fix · always · sticks

Moving a file left its lines of the mutation allowlist under the old name, and the criteria that name it as they were. A rename is searched in every tracked file, not only in the code.

Check: none — the next `pnpm mutate` of the file turns red by itself

## 2026-12-26 · english-names · 6→7
Class: should-fix · sometimes · sticks

The exceptions of the guard came from the English texts, so a Spanish placeholder inside one of them (`{rama}`) excused itself. A place in a text is a name and is checked as one.

Check: src/main/rules.test.ts «names are in english»

## 2026-12-26 · night-queue · 6→7
Class: blocks · rare · sticks

A recording that opened works wrote their folders into the person's real `~/.claude.json`: the launcher set Atril's home and Claude's folder, but not that file, which lives beside it. Whatever a drive can write to has to be pointed away from the person's.
Check: scripts/cdp-record.test.ts «launch starts a dev atril only inside the safe setup»

## 2026-12-26 · point-and-ask · 6→7
Class: should-fix · sometimes · sticks

Escape did nothing after a press on the picture: a press on what takes no focus gives it to the box around, and the test pressed with `fireEvent`, which moves none. Keys after a press are tested with `user.click`.
Check: src/renderer/chat/point.test.tsx «a point of the screen is pressed to be told and not used»

## 2026-12-26 · point-and-ask · 6→7
Class: should-fix · rare · sticks

An answer awaited wrote into a message box that was gone, or that was answering a question. What waits for main checks again, on coming back, that its place is still there and still takes it.
Check: src/renderer/chat/point.test.tsx «an answer that comes once the work is left is dropped»

## 2026-12-26 · point-and-ask · 6→7
Class: nit · sometimes · sticks

The words of a drawing were its CSS, and a submit button had none: `textContent` is not what is seen. Each kind of element says its words in its own place.
Check: src/renderer/qa-page.test.ts «the element at a point says where it is»

## 2026-12-26 · point-and-ask · 6→7
Class: nit · rare · sticks

A cut by length split an emoji. Text of others is cut by code points.
Check: src/main/qa-live.test.ts «what the page says is only words»

## 2026-12-26 · point-and-ask · 6→7
Class: nit · rare · self-heals

A phone's picture had a limit for each step and none for the whole, which the live view already had.
Check: src/main/qa-live.test.ts «a phone gives its picture»

## 2026-12-26 · point-and-ask · 6→7
Class: nit · rare · sticks

A test's times were loosened because it was red once, with a mutation running beside it; alone it was green. A test that fails under load is run alone before it is touched.
Check: none — a judgement made while running tests

## 2026-12-26 · point-and-ask · 6→7
Class: should-fix · sometimes · sticks

A press on the picture fell up to 15 px to the left: the size asked of Chrome leaves the scrollbar out, and the picture has it (measured: 741 against 756). It was already so in «Tomar el control». The double had both sizes the same.
Check: src/main/qa-live.test.ts «a press and a text reach the device only while it is held»

## 2026-12-26 · pods-see · 6→7
Class: should-fix · sometimes · sticks

The contract asked for one button without kubectl and the screen had two: with only the one that installs, there was no way to look again. The contract was wrong and now says both.
Check: src/renderer/pods/pods.test.tsx «why there are no pods is said with one button»

## 2026-12-26 · pods-see · 6→7
Class: should-fix · sometimes · sticks

A pod that had not been ready for ten minutes said «hace 3 d», since an old restart: the approach gave an order that its own criterion denied. A date shown beside a state is taken from what made that state.
Check: src/main/pods.test.ts «the worst container speaks for its pod»

## 2026-12-26 · pods-see · 6→7
Class: should-fix · rare · sticks

An answer slower than the round that asks for it was dropped each time, and the detail stayed on «Leyendo…» for ever: what is asked in rounds waits for its own answer before asking again.
Check: src/renderer/pods/pods.test.tsx «it is asked again only while it is looked at»

## 2026-12-26 · pods-see · 6→7
Class: nit · sometimes · sticks

On changing cluster the rail went on counting the pods of the one before, and going back to it showed old ones as new: what belongs to a choice goes with it.
Check: src/renderer/pods/pods.test.tsx «the cluster chosen is kept»

## 2026-12-26 · pods-see · 6→7
Class: nit · sometimes · self-heals

A list that came with the window hidden asked for a detail: each thing that asks looks at whether it is seen.
Check: src/renderer/pods/pods.test.tsx «it is asked again only while it is looked at»

## 2026-12-26 · pods-see · 6→7
Class: nit · rare · sticks

A certificate out of date read as a session that had ended, by the bare word «expired».
Check: src/main/pods.test.ts «why a cluster cannot be read»

## 2026-12-26 · pods-see · 6→7
Class: nit · rare · sticks

The choice of cluster was tested only against the window's double: nothing would have seen it lost on restart.
Check: src/main/ui.test.ts «keeps the chosen cluster and drops what is not a name»

## 2026-12-26 · pods-see · 6→7
Class: nit · rare · sticks

The events were cut to the last 20 and the contract did not say it.
Check: none — a limit left out of a contract is seen only by reading

## 2026-12-26 · mcp-door · 6→7
Class: should-fix · rare · sticks

One field, `trouble`, meant «it is shut» for the card and «the last thing failed» for the server: a failed change of key said that nobody could come in while the old key worked. What failed goes to who asked; a state says only how it is.
Check: src/main/mcp/door.test.ts «a key that cannot be changed is still the one, and a changed one lets nobody finish»

## 2026-12-26 · mcp-door · 6→7
Class: should-fix · sometimes · sticks

A rule about the times of the notices was kept between additions and not inside one, which brings several. Where a function takes a list, its test brings two.
Check: src/main/notices.test.ts «no two notices have the same time»

## 2026-12-26 · mcp-door · 6→7
Class: should-fix · sometimes · self-heals

A changed key was looked at when a request comes in, and a request lasted 50 s. What takes a right away also ends what is under way with it.
Check: src/main/mcp/door.test.ts «a key that cannot be changed is still the one, and a changed one lets nobody finish»

## 2026-12-26 · mcp-door · 6→7
Class: should-fix · rare · sticks

A store that answers `{ error }` can also throw, and the card said «Copied» whatever `copy` answered. An answer that says whether it could is read.
Check: src/renderer/settings/otherai.test.tsx «why the door did not open is said»

## 2026-12-26 · mcp-door · 6→7
Class: should-fix · sometimes · self-heals

A card that says when somebody last came in read it once, on opening: just when it is looked at to see whether it worked, it was old.
Check: src/renderer/settings/otherai.test.tsx «who comes in is seen without leaving the card»

## 2026-12-26 · mcp-door · 6→7
Class: should-fix · always · sticks

A command for another program was written from its documentation's example: it worked in one folder and only once. A line the person will paste is run with the real program, in a throwaway home, twice.
Check: src/main/mcp/door.test.ts «the key is kept, changed and never shown»

## 2026-12-26 · mcp-acts · 6→7
Class: blocks · sometimes · sticks

Every way of typing into a terminal ends in an Enter, and only one of them looked at what was on screen first. The guard goes in what types, not in each who asks.
Check: src/main/status-free-text.test.ts «nothing Atril types chooses for the person»

## 2026-12-26 · mcp-acts · 6→7
Class: blocks · rare · sticks

A text was checked before being cleaned, and typed after. What is checked is what will be used.
Check: src/main/mcp/tools.test.ts «what asks for leave»

## 2026-12-26 · mcp-acts · 6→7
Class: should-fix · sometimes · sticks

A command shown on one line is not the command: its line breaks say where a comment ends. What a person approves is shown as it will run.
Check: src/main/agent-hook-waits.test.ts «a permission names the tool it waits for»

## 2026-12-26 · mcp-acts · 6→7
Class: should-fix · always · sticks

A request to approve showed ids. The test goes through every tool that names a thing and says what of it is shown.
Check: src/main/mcp/tools.test.ts «what is behind each name is shown»

## 2026-12-26 · mcp-acts · 6→7
Class: should-fix · always · sticks

A description offered «how many places» and the handler only knew one up or one down. What a tool offers is read off its handler.
Check: none — the enum of `move_in_line` is one line beside its description

## 2026-12-26 · search-everything · 6→7
Class: should-fix · sometimes · sticks

A message chosen in the palette was gone to again each time the conversation came back from the terminal: what is asked for once was kept as a state. An order is dropped once done.
Check: src/renderer/palette/said.test.tsx «a message chosen in the palette is gone to in its work»

## 2026-12-26 · search-everything · 6→7
Class: should-fix · rare · sticks

After removing a kept message that was gone, the box went on saying it was: the empty words of the list matched the empty box.
Check: src/renderer/chat/find.test.tsx «a kept message that is gone and removed is no longer spoken of»

## 2026-12-26 · search-everything · 6→7
Class: nit · always · sticks

The user map went on naming the works of the palette by their branch, one line under the paragraph that was edited.
Check: none — the map's prose is read, not run

## 2026-12-26 · row-cards · 6→7
Class: blocks · sometimes · sticks

Words only for a screen reader went away with the drawing they were in: `display: none` takes both. What is not to be seen but has to be heard is clipped.
Check: src/renderer/projects.test.ts «a work is one card»

## 2026-12-26 · row-cards · 6→7
Class: should-fix · always · sticks

A class was shared by rows that were out of the change, and all of them changed. The photo of a change includes what it says it leaves alone.
Check: src/renderer/projects.test.ts «a work is one card»

## 2026-12-26 · row-cards · 6→7
Class: should-fix · sometimes · sticks

A box around each row came from another part's style: both used one plain word as a class. A state (`live`, `over`) is never styled alone.
Check: src/renderer/projects.test.ts «a work is one card»

## 2026-12-27 · chat-events · 6→7
Class: should-fix · sometimes · sticks

A text was cut to its limit before looking for the tag that closes it, so the long ones were lost whole. Cut last, once it is read.
Check: src/main/chat-events.test.ts «whatever happens becomes an event»

## 2026-12-27 · chat-events · 6→7
Class: should-fix · sometimes · sticks

What is cut with an ellipsis has to be readable somewhere. Opening the line shows it whole.
Check: none — jsdom has no layout; seen in the drive

## 2026-12-27 · chat-events · 6→7
Class: should-fix · rare · sticks

A message for «any other failure» named a cause it did not know. What is not known is not said.
Check: src/renderer/chat/events.test.tsx «what stops the agent says why and how to go on»

## 2026-12-27 · api-stop · 6→7
Class: blocks · always · sticks

A new reason for an old state was told where I looked and not where the person looks first: the Mac's notice had its own words. Each place that says a state has a case for the new one.
Check: src/main/notify.test.ts «every type is titled by what it is about»

## 2026-12-27 · api-stop · 6→7
Class: should-fix · sometimes · sticks

The hook hears the subagents too, with `agent_id`. An event is not the agent's until that is looked at.
Check: src/main/agent-hook-stop.test.ts «an agent that Claude fails stops working»

## 2026-12-27 · api-stop · 6→7
Class: should-fix · sometimes · sticks

A state that used to hold a queue back stopped holding it. Who waits on «working» is looked for before a case leaves it.
Check: src/main/line.test.ts «the line does not spend its tasks while Claude fails»

## 2026-12-27 · pods-watch · 6→7
Class: should-fix · always · sticks

A button that moves its own row took the keyboard's place away: the row was in two lists, so it was made again. One list, and what is unmarked stays where it is until the next visit.
Check: src/renderer/pods/pods.test.tsx «what is watched is always in sight»

## 2026-12-27 · pods-watch · 6→7
Class: should-fix · sometimes · sticks

A list drawn only from a good answer hides what the person marked just when the answer is bad. What is the person's own is shown from what is kept.
Check: src/renderer/pods/pods.test.tsx «what is watched and has no pods can be unmarked»

## 2026-12-27 · pods-watch · 6→7
Class: should-fix · rare · sticks

What a loop decides after waiting was decided on what there was before: it told about a cluster with nothing marked any more, and went on counting from the last time.
Check: src/main/podwatch.test.ts «a cluster with nothing marked any more is not told»

## 2026-12-27 · pods-watch · 6→7
Class: should-fix · rare · sticks

Any error reading a file was taken as an empty one, and the next write lost what it had. Only a missing file is empty; `kept.ts` already did it so.
Check: src/main/podwatch.test.ts «a damaged file is put aside and one that cannot be read is not written over»

## 2026-12-27 · pods-watch · 6→7
Class: nit · rare · sticks

Going back after a failed write put the whole list back, with what another had just failed to add. Each undoes only its own.
Check: src/main/podwatch.test.ts «two that cannot be written are both refused»

## 2026-12-27 · pods-why · 6→7
Class: blocks · sometimes · sticks

What blanks secrets was proved with the shapes its writer had in mind: a quote with a backslash, an arrow, a flag and a password with `@` went out whole. A rule like that is tried with how programs really print, not with how it was written.
Check: src/main/podwhy.test.ts «what looks like a secret does not leave»

## 2026-12-27 · pods-why · 6→7
Class: should-fix · sometimes · sticks

An answer about one fall was looked up by the name of the pod, which outlives it, and was shown at the next. What is said of an event is tied to the event and let go when it ends.
Check: src/main/notices.test.ts «why goes on the notice of its fall»

## 2026-12-27 · pods-why · 6→7
Class: should-fix · sometimes · sticks

«Not read» and «read, and empty» were made the same empty text, and the person was told that the pod was silent.
Check: src/main/podwhy.test.ts «with nothing to read Claude is not asked»

## 2026-12-27 · kube-connect · 6→7
Class: should-fix · sometimes · self-heals

«Not again after a failure» was read before the question and written after it, so two at once both went. A rule about what was already asked has to hold while it is being asked: the next one waits for the last.

Check: src/main/kubelogin.test.ts «one that may open the browser is not asked twice»

## 2026-12-27 · kube-connect · 6→7
Class: should-fix · sometimes · sticks

A row that says «it comes back by itself» kept on saying so after what was going to bring it back had stopped. A promise on screen ends where the code behind it does.

Check: src/renderer/settings/kube.test.tsx «it notices the sign-in by itself»

## 2026-12-27 · terminal-helper · 6→7
Class: blocks · always · sticks

The terminal could not open in a new checkout until somebody ran `pnpm run rebuild` (noted before, in words only), and each drive showed it as if it were the stand-in's fault. An error on screen in a drive is followed to its cause before it is called part of the set-up.
Check: src/main/packaging.test.ts «the terminal's helper can run»

## 2026-12-27 · recorder-still · 6→7
Class: should-fix · sometimes · sticks

A video showed a card without its reason while the page had it: the recorder had lost the last change before the screen went still. A video that contradicts the page is compared with a photo taken in the same second.
Check: scripts/cdp-record.test.ts «a screen that goes still is recorded as it ended»

## 2026-12-27 · one-shot · 6→7
Class: blocks · rare · sticks

`--tools ''` was taken for «no tools», and it only takes away those of Claude Code: a diff written by a stranger was read with the person's own MCP servers at hand. The same line was copied in six places, so it was wrong in six.
Check: src/main/oneshot.test.ts «nobody asks Claude by hand»

## 2026-12-27 · board · 6→7
Class: nit · rare · self-heals

A test said that a text does not hold «W9», and the text carries a temporary folder whose random name did. What must be absent is looked for by words that nothing random can write.

Check: src/main/qa-report.test.ts «the qa prompt asks for a report per criterion»

## 2026-12-27 · saved-asks · 6→7
Class: should-fix · rare · sticks

A test compared the focused field with `toEqual`, which takes two empty fields for the same one: it stayed green with the focus in the wrong field. An element is compared with `toBe`.

Check: src/renderer/asks/asks.test.tsx «a saved request asks for its blanks»

## 2026-12-27 · night-queue · 6→7
Class: should-fix · always · self-heals

«Saved» was added to the foot of the message box and the width at which its context takes a row of its own stayed at 380 px: at 1240 px the send button sat on the border. Whoever adds a piece to a row that folds by width adds its width to the fold, and looks at 1240.

Check: src/renderer/chat/seen.test.tsx «a narrower window keeps the end in sight»

## 2026-12-27 · pods-changed · 6→7
Class: should-fix · always · sticks

Two sibling elements were given the same `key`, the id of the pod: React kept the one of the pod before and it piled up under the next. The test only looked at a pod whose answer had not come. What is of one thing gets the key once, on its container, and the test goes back to a thing already seen.

Check: src/renderer/pods/changed.test.tsx «it is asked once for each pod»

## 2026-12-27 · pods-changed · 6→7
Class: should-fix · sometimes · sticks

The text blanked for keys included Atril's own words, `name: version`, and `keycloak: 21.0` read as a key with its value. Only what others say is blanked, before it is joined to what Atril says.

Check: src/main/podchange.test.ts «the task says what fell»

## 2026-12-27 · pods-changed · 6→7
Class: should-fix · sometimes · sticks

A button to check again called a road that keeps silent unless it is told that a person pressed, and nobody told it. A button that asks again says that it is a press.

Check: src/renderer/pods/changed.test.tsx «it is asked once for each pod»

## 2026-12-27 · pods-changed · 6→7
Class: should-fix · rare · sticks

`git log` was read without closing a setting of the person's that adds lines to what it prints (`log.showSignature`). Output that is parsed closes the settings that change it.

Check: src/main/podchange.test.ts «a signed change keeps its title»

## 2026-12-27 · pods-charts · 6→7
Class: should-fix · sometimes · self-heals

What could not be read was shown as what is not there: a failed read of the limits became «no limit». A failure and an empty answer are two values, up to the screen.
Check: src/main/podusage.test.ts «the use of a pod»

## 2026-12-27 · pods-charts · 6→7
Class: should-fix · rare · self-heals

What expires was only thrown away when something new arrived, so it lived for as long as nothing did. Expiry goes with the reading, not with the writing.
Check: src/main/podusage.test.ts «three hours are kept»

## 2026-12-27 · pods-rollout · 6→7
Class: should-fix · sometimes · self-heals

What hangs from another question was asked again only when that one went well, so on failure its old answer stayed as if it were now. When the first fails, what hangs from it goes too.
Check: src/renderer/pods/rollout.test.tsx «the lines go when the cluster does not answer»

## 2026-12-27 · pods-rollout · 6→7
Class: nit · rare · self-heals

A late answer was told by whom it asked about, and there were two questions about the same. Each question is its own thing: compare the question, not its subject.
Check: src/renderer/pods/rollout.test.tsx «only the last answer counts, and only while it is looked at»

## 2026-12-27 · pods-rollout · 6→7
Class: nit · rare · sticks

A test of «meanwhile» held the wrong question, and what it watched never happened. Before letting go, prove that the one held has been asked.
Check: src/main/podwatch.test.ts «deployments are only asked where one is watched»

## 2026-12-27 · pods-logs · 6→7
Class: should-fix · sometimes · sticks

What tells an error was tried with examples of my own making, all alike. Before trusting a pattern over what others write, try it with real lines of each program it will meet: Postgres, Java, PHP, Python, kubelet.
Check: src/main/podlogs.test.ts «what counts as an error»

## 2026-12-27 · pods-logs · 6→7
Class: should-fix · sometimes · sticks

A program's own words came in the place of its data, and were read as data. What does not have the shape of a line is not a line: it is why there is none.
Check: src/main/podlogs.test.ts «what kubectl says in place of the lines is why they are missing»

## 2026-12-27 · pods-logs · 6→7
Class: should-fix · sometimes · sticks

A list was cut at 50 without saying so, when the lines beside it did say it. Every limit has its sentence.
Check: src/renderer/pods/logs.test.tsx «what is missing is said»

## 2026-12-27 · pods-logs · 6→7
Class: should-fix · sometimes · sticks

A button that goes off or away when pressed takes the focus out of the panel, and Escape with it. After what it answered, the focus goes back in.
Check: src/renderer/pods/logs.test.tsx «a word is searched in every pod»

## 2026-12-27 · pods-logs · 6→7
Class: should-fix · rare · sticks

A panel hung from a list, and went when the list was empty. What the person opened is not inside the condition of something else.
Check: src/renderer/pods/logs.test.tsx «only a choice closes the search»

## 2026-12-27 · pods-ahead · 6→7
Class: should-fix · sometimes · sticks

A sum over nothing is NaN, and every comparison with it is false: «I cannot tell» came out as «all is well». What has not been measured is asked about by itself, before comparing.
Check: src/main/podahead.test.ts «memory that will not last»

## 2026-12-27 · pods-ahead · 6→7
Class: should-fix · sometimes · sticks

A clock of «so long in a row» went on while nobody was looking. What cannot be seen breaks the row.
Check: src/main/podahead.test.ts «memory that will not last»

## 2026-12-27 · pods-ahead · 6→7
Class: should-fix · sometimes · self-heals

A trend was tried only with straight lines. Before a rule warns somebody, try it with the shapes that are well: starting up, level, saw teeth, one jump.
Check: src/main/podahead.test.ts «memory that will not last»

## 2026-12-27 · pods-ahead · 6→7
Class: nit · sometimes · self-heals

An answer half empty was taken as an answer, and its next turn was hours away. How long until it is asked again depends on what came.
Check: src/main/podahead.test.ts «a certificate that ends»

## 2026-12-27 · pods-compare · 6→7
Class: should-fix · sometimes · sticks

Two questions to one place were joined to ask once, and their answers were never taken apart again. What is asked for two is given back to each its own.
Check: src/main/podcompare.test.ts «two environments side by side»

## 2026-12-27 · pods-compare · 6→7
Class: should-fix · sometimes · sticks

A button that goes away with its own press leaves the focus on nothing, and Escape with nobody to hear it. Whoever takes away what was pressed says first where the focus goes.
Check: src/renderer/pods/compare.test.tsx «what is left to go up»

## 2026-12-27 · pods-compare · 6→7
Class: nit · rare · sticks

One failure for both sides was told as of the first. When an answer names who failed, a test makes the second fail.
Check: src/main/podcompare.test.ts «a side that cannot be read is said»

## 2026-12-27 · pods-compare · 6→7
Class: nit · sometimes · sticks

A sentence written for each side was repeated when both were one place, and said when it did not apply. What is said of a thing is said once for each thing, not for each place where it shows.
Check: src/renderer/pods/compare.test.tsx «one who sees only what is asked for is told it once»

## 2026-12-27 · pods-compare · 6→7
Class: nit · rare · sticks

«None» was said for «none or several». A sentence for an answer that covers two cases is true in both.
Check: src/renderer/pods/compare.test.tsx «what is left to go up»

## 2026-12-27 · worktree-rows · 6→7
Class: should-fix · rare · sticks

A command was cut at `;` and `|` before its quotes were read, so what was inside a quoted value came out as words of its own and was written to disk. Whatever keeps a part of a command reads it word by word first.
Check: src/main/worktrees.test.ts «the hook keeps only the names»

## 2026-12-27 · worktree-rows · 6→7
Class: should-fix · sometimes · sticks

«Its own» was told by comparing with a folder that also moves, so the answer changed when the other caught up. Compare with the point it left from, that does not move.
Check: src/main/worktrees.test.ts «how far each one is»

## 2026-12-27 · phone · 6→7
Class: should-fix · rare · sticks

«Recorded before it opened» was decided by comparing the phone's clock with the Mac's. Two clocks never say which came first: what each opening gives and the other has to repeat does.
Check: src/main/phone/server.test.ts «what was recorded before it opened again runs nothing»

## 2026-12-27 · phone · 6→7
Class: should-fix · sometimes · sticks

What the phone saw and what the Mac compared it with were taken under different conditions, so a paused agent always looked changed. Both sides of a comparison come from the same reading.
Check: src/main/phone/ops.test.ts «what the phone sees of each work»

## 2026-12-27 · phone · 6→7
Class: should-fix · rare · sticks

«On its way» lived in the component, and a screen that can be left loses it: the same thing could be sent twice. What is in flight belongs to the page, by name, not to who draws it.
Check: src/renderer/phone/phone.test.tsx «who leaves while it is on its way finds it so»

## 2026-12-27 · phone · 6→7
Class: should-fix · rare · sticks

A list that is read every few seconds moves under the finger, and the press lands on another card with all its checks right.
Check: src/renderer/phone/phone.test.tsx «a press just after something moved counts for nothing»

## 2026-12-27 · center-tabs · 6→7
Class: should-fix · sometimes · sticks

Closing something moved the focus as if it had been the one in sight, so whoever was writing lost their box. Where the focus goes depends on where it was, not only on what is closed.
Check: src/renderer/tabs.test.tsx «closing another one leaves the focus where it was»

## 2026-12-27 · center-tabs · 6→7
Class: should-fix · sometimes · sticks

«Go to it when it is open» replaced what was open with an empty order, and the file chosen was lost. An order that says nothing changes nothing.
Check: src/renderer/tabs.test.tsx «a file named in the chat opens beside it»

## 2026-12-27 · center-tabs · 6→7
Class: should-fix · sometimes · self-heals

A second place that asks every second was given `true` where the first one asked whether it was in sight. What polls takes that answer from the same place.
Check: src/renderer/tabs.test.tsx «a device that nobody sees is not asked for»

## 2026-12-27 · center-tabs · 6→7
Class: should-fix · sometimes · self-heals

A thing covered by two others was asked for, and only the top one knew: when it went, the other was still over it. Uncovering asks what covers it, not what is seen now.
Check: src/renderer/tabs.test.tsx «the code of a box takes the place of the tabs»

## 2026-12-27 · center-tabs · 6→7
Class: nit · sometimes · sticks

What was in front of the window went with the conversation because it lived in the same box: clashes and a stuck agent stopped being said. A warning is not part of what it is about.
Check: src/renderer/tabs.test.tsx «what the work has to say stays over what is open»

## 2026-12-27 · bot-drawn · 6→7
Class: should-fix · sometimes · sticks

A dialog that takes files cancelled every drop, and dragging text into its own boxes stopped working. Who listens on a whole area takes only what is its own.
Check: src/renderer/bots/edit.test.tsx «an image is dropped on the dialog»

## 2026-12-27 · bot-drawn · 6→7
Class: should-fix · rare · sticks

The drawer was tested alone and the window with a double: taking the line that joins them left every test green. A new channel is called once through what registers it.
Check: src/main/bots.test.ts «Atril looks by itself while it is open, except for a photograph»

## 2026-12-27 · bot-drawn · 6→7
Class: nit · rare · sticks

What takes time to read arrived after another choice and replaced it. An answer that comes late looks at whether it is still the last thing asked.
Check: src/renderer/bots/edit.test.tsx «the last thing chosen is what is worn»

## 2026-12-27 · bot-drawn · 6→7
Class: nit · sometimes · sticks

A radio marked under something else that is worn cannot be pressed: it gives no change. Only what is in force is marked.
Check: src/renderer/bots/edit.test.tsx «the last thing chosen is what is worn»

## 2026-12-27 · bot-drawn · 6→7
Class: nit · sometimes · sticks

A button that goes off when pressed drops the focus on the page, and a dialog's Escape hangs from the focus. Before turning it off, the focus goes somewhere that stays.
Check: src/renderer/bots/edit.test.tsx «Claude draws a face»

## 2026-12-27 · phone-mrs · 6→7
Class: blocks · always · sticks

The phone asked Claude for a comment on no thread by the name the comment is sent to, and the Mac knows that one by another: it always answered that the thread was not there. Two screens over the same handlers use the same names: read what the first one sends.

Check: src/renderer/phone/mrs.test.tsx «Claude writes and the person sends»

## 2026-12-27 · phone-mrs · 6→7
Class: blocks · sometimes · sticks

Words the person wrote over Claude's were taken for Claude's, and pressing again threw them away. What is kept to go back to has to be told apart from what was written since.

Check: src/renderer/phone/mrs.test.tsx «Claude writes and the person sends»

## 2026-12-27 · phone-mrs · 6→7
Class: blocks · sometimes · sticks

A question that was open went on being asked while what it was about changed under it, and the yes went out for a commit nobody had read. A confirmation belongs to the thing it was asked for, and goes with it.

Check: src/renderer/phone/mrs.test.tsx «approving takes two presses»

## 2026-12-27 · phone-mrs · 6→7
Class: should-fix · sometimes · sticks

A reading that failed took away what had been read, and with it the box that said why something was not sent. An error is added to what is on screen; it does not replace it.

Check: src/renderer/phone/mrs.test.tsx «a thread is answered»

## 2026-12-27 · phone-mrs · 6→7
Class: should-fix · sometimes · sticks

Why something failed was kept in the screen that sent it, so who had left never knew. What is kept outside of the screen while it is on its way is kept outside when it ends too.

Check: src/renderer/phone/mrs.test.tsx «a thread is answered»

## 2026-12-27 · phone-mrs · 6→7
Class: should-fix · sometimes · self-heals

A new place was only read while the link was good, and with the link lost it was blank. Every place says what it is waiting for, or why it has nothing.

Check: src/renderer/phone/mrs.test.tsx «the forge is not asked on a clock»

## 2026-12-27 · phone-mrs · 6→7
Class: nit · always · sticks

The button that was pressed went with its press and the focus fell to the page. Where a question takes the place of its button, the focus goes to it, and back.

Check: src/renderer/phone/mrs.test.tsx «approving takes two presses»

## 2026-12-27 · phone-install · 6→7
Class: should-fix · always · sticks

A new address was allowed by a new criterion while the old one still said that every other address answers 404. Before writing a criterion that opens something, look for the one that says it is shut, and amend it.

Check: none — two criteria that contradict each other are only seen by reading them

## 2026-12-27 · phone-install · 6→7
Class: should-fix · always · sticks

A hint that goes away by itself where the system can tell came back for ever where it cannot. What cannot be known is asked of the person with a word that serves for both.

Check: src/renderer/phone/phone.test.tsx «it says how to have it as an app»

## 2026-12-27 · phone-home · 6→7
Class: should-fix · rare · sticks

A criterion amended to reach one more screen kept the proofs of the others: they passed with the guard of the new screen taken out. An amended criterion needs a proof on what it adds.
Check: src/renderer/phone/changes.test.tsx «what a work has changed is read on the phone»

## 2026-12-27 · phone-home · 6→7
Class: nit · sometimes · self-heals

A button moved to a bar that is always there kept the condition of the place it came from: pressed before the works were read, it did nothing until they came.
Check: src/renderer/phone/phone.test.tsx «the first line says how everything is»

## 2026-12-27 · phone-home · 6→7
Class: nit · sometimes · sticks

Reading a list again left what was open inside it as it was read the first time.
Check: src/renderer/phone/changes.test.tsx «what a work has changed is read on the phone»

## 2026-12-27 · phone-find · 6→7
Class: blocks · sometimes · sticks

A hook that watches an element was called in a component that sometimes draws another thing: opened there, the element was not yet, and the page broke; gone and back, it watched the one before. What watches an element lives in the component that always draws it.
Check: src/renderer/phone/search.test.tsx «a file is read on the phone»

## 2026-12-27 · phone-find · 6→7
Class: should-fix · sometimes · sticks

The names that say «private» were tried only as one would write them well: `\b` takes `_` as part of a word, so `claves_banco.txt` was shown. A list that leaves things out is tried with separators, copies and capitals.
Check: src/main/phone/files.test.ts «files are found by name, never the private ones»

## 2026-12-27 · phone-find · 6→7
Class: should-fix · sometimes · sticks

Again, what came of something long was kept in the screen that asked for it, and lost with it.
Check: src/renderer/phone/search.test.tsx «a repo is downloaded and a task starts in it»

## 2026-12-27 · phone-faces · 6→7
Class: should-fix · always · sticks

The reach of a small button came from a pseudo-element around it, and `overflow: hidden` for its ellipsis cut it: 14 px to press. What clips its text grows with padding. The check that measured buttons left out that class by name.
Check: none — jsdom lays nothing out; the drive of the real app now measures the balloon's title too

## 2026-12-27 · phone-faces · 6→7
Class: should-fix · always · sticks

A finished subagent lost what it was asked, and the test had been written from the code: it held the defect in place. The expected text is written from the criterion.
Check: src/renderer/phone/faces.test.tsx «a work lists its subagents»

## 2026-12-27 · phone-faces · 6→7
Class: should-fix · sometimes · sticks

What the person had pressed kept a mark of how it was then, and nobody took it back when that changed. What is derived from the data is derived again, not kept with the press.
Check: src/renderer/phone/faces.test.tsx «a bot that waited while it was in sight gives its place once answered»

## 2026-12-27 · phone-faces · 6→7
Class: should-fix · rare · sticks

The guard against a press on what has just moved lets the person's own through; a second tap answered the next question, unread. What one press brings under the finger is a surprise too.
Check: src/renderer/phone/faces.test.tsx «a second tap does not answer the next question, and the first answers are kept»

## 2026-12-27 · phone-faces · 6→7
Class: nit · rare · sticks

What was in sight was remembered with nothing waiting, and came back before the one that waited longest.
Check: src/renderer/phone/faces.test.tsx «a bot that waited while it was in sight gives its place once answered»

## 2026-12-27 · phone-faces · 6→7
Class: nit · sometimes · sticks

Again, what the person had done was kept in the piece of screen where they did it, and lost with it: the first answers to a bot.
Check: src/renderer/phone/faces.test.tsx «a second tap does not answer the next question, and the first answers are kept»

## 2026-12-27 · phone-faces · 6→7
Class: nit · rare · self-heals

Whether a bot works was read from its latest message alone, and the Mac reads it from any that goes on.
Check: src/main/phone/ops.test.ts «now has the bots, and the works come without them»

## 2026-12-27 · phone-faces · 6→7
Class: nit · sometimes · sticks

A name for screen readers took the place of the words on the button, so who speaks to the phone could not press it by what it says.
Check: src/renderer/phone/faces.test.tsx «all that waits, in one list over the home»

## 2026-12-27 · phone-team · 6→7
Class: should-fix · sometimes · sticks

What moves a list may be outside it: a line that comes over it pushes every button under the finger. What is watched for moving is all that can move it.
Check: src/renderer/phone/team.test.tsx «a press just after the Mac is back counts for nothing»

## 2026-12-27 · phone-team · 6→7
Class: should-fix · sometimes · sticks

The words that did not land outlived the screen and the reason did not: who came back found them in the box with nothing said. Both are kept under the same name.
Check: src/renderer/phone/team.test.tsx «why it did not land is there for who looked away meanwhile»

## 2026-12-27 · phone-team · 6→7
Class: should-fix · sometimes · sticks

A thing with no end was taken as going on, and one that was cut off has no end either: its time went on for ever.
Check: src/renderer/phone/team.test.tsx «each subagent says what it is at, and pressed, all it did»

## 2026-12-27 · subagent-tags · 6→7
Class: should-fix · sometimes · sticks

A column of `fit-content()` does not cut its text while the grid inside it keeps `min-width: auto`: jsdom has no layout, so the tests were green with a row of nothing but branch.
Check: none — jsdom has no layout; the drive of each window takes a name of 60 characters

## 2026-12-27 · subagent-tags · 6→7
Class: should-fix · sometimes · sticks

A pattern taken from another criterion brought its ceiling along: there a wrong name was dropped by asking git, here nothing asked.
Check: src/main/team.test.ts «a subagent tells the branch it made»

## 2026-12-27 · compact-icon · 6→7
Class: nit · always · sticks

Moving something on screen left two sentences of the spec saying where it was before: only the criteria with its name had been looked for, not those that name its neighbours.
Check: none — it is prose about a place; before moving a thing, search the spec for each word that stands beside it

## 2026-12-27 · phone-mrs · 6
Class: should-fix · sometimes · sticks

A thread about a whole file has no line, and two lines without a number are equal: it was shown beside the first removed line. What may be missing on both sides is asked for before it is compared.
Check: src/renderer/phone/mrs.test.tsx «each thread shows its own line»

## 2026-12-27 · dictation · 6→7
Class: should-fix · sometimes · self-heals

A panel that hears Escape stopped hearing it when something in it that takes no focus was pressed: the focus went to the page. What hears the keyboard can hold the focus itself.
Check: src/renderer/dictation/Dictate.test.tsx «what is said ends in the box and is not sent»

## 2026-12-27 · dictation · 6→7
Class: should-fix · always · sticks

A delta carried two criteria of the capability copied as they were, unmarked: landing stops halfway on an id that already exists.
Check: scripts/land.py

## 2026-12-27 · chat-console · 6→7
Class: should-fix · rare · sticks

Something private was taken out by looking for it whole, after another part had cut the text by length: half of it was not recognised and went on. Take it out before cutting, or drop the piece the cut leaves.
Check: src/main/chat.test.ts «an answer in a later page finds its command»

## 2026-12-27 · chat-console · 6→7
Class: nit · rare · sticks

A command made shorter to be read was also the one copied, and it no longer ran. What is copied is checked by running it, not by reading it.
Check: src/preload/words.test.ts «a command reads from the folder of its work»

## 2026-12-28 · permission-facts · 6→7
Class: blocks · sometimes · sticks

A state that waits for one thing was erased by events of other things that run beside it. What waits is kept by what it is, and only its own end takes it away.
Check: src/main/agent-hook-waits.test.ts «a permission names the one that is asked for, not the last tool»

## 2026-12-28 · permission-facts · 6→7
Class: should-fix · rare · sticks

A pattern that takes quoted text out of a command began in the middle of another quote. Text with quotes is read from its first character, and what is not understood is left in. The same test holds the options that bring others (`@file`), a writing subcommand and capitals.
Check: src/main/permission.test.ts «each command is judged by what it says»

## 2026-12-28 · permission-facts · 6→7
Class: should-fix · sometimes · self-heals

A test waited for something to be gone that had never come yet, so it went on at once and then saw the late call. It waits for the call first.
Check: src/renderer/activity.test.ts «what is not asked is seen and taken back»

## 2026-12-27 · phone-find · 6→7
Class: should-fix · rare · sticks

A screen that is kept to come back to was only tried by going to it: opened first, without the list that is read on the way, it broke whole. Each screen that is kept is tried also as the first one.
Check: src/renderer/phone/mrs.test.tsx «an MR is still there after the page is read again»

## 2026-12-27 · delivery · 6→7
Class: blocks · always · sticks

Tests that had only run on the machine they were written on leaned on what it has: ripgrep, a terminal type, an output without colours. A clean machine is the only one that tells.
Check: scripts/delivery.test.ts «GitHub runs the same gates as the Mac»

## 2026-12-27 · delivery · 6→7
Class: should-fix · rare · sticks

A job that builds a release took the commit that started its run, and a waiting run is replaced by a later one: what is built is named by its tag.
Check: scripts/delivery.test.ts «a release is not seen before its files»

## 2026-12-27 · delivery · 6→7
Class: should-fix · always · sticks

The licences were counted from `package.json`, and a compiled command brings its own dependencies inside.
Check: none — nothing in the repo knows what is inside a binary built elsewhere; when Libretto's version moves, make `resources/libretto-modules.LICENSE` again

## 2026-12-27 · delivery · 8
Class: blocks · sometimes · sticks

A test ended while work it had started was still going, and what that work did next failed the whole run on a slower Mac. A test waits for what it starts.
Check: none — Vitest already fails the run on an unhandled rejection; which test left it is read in its trace

## 2026-12-28 · permission-facts · 6→7
Class: blocks · sometimes · sticks

The window is told of a change of state and not of what waits, so a second permission straight after the first left the first command on its card. Driving the app with one wait after another shows it; the time of the wait is what tells one from the next.
Check: src/main/status.test.ts «a wait that takes the place of another is told»

## 2026-12-28 · bot-new · 6→7
Class: blocks · rare · sticks

What the person wrote was taken off the disk before the other program had it, so a failure in between lost it. It leaves the disk when the other side has answered.
Check: src/main/bots.test.ts «what a new bot has to do is kept until openbot has it»

## 2026-12-28 · bot-new · 6→7
Class: should-fix · always · sticks

A button that goes when it is pressed takes the focus with it, and the window no longer hears Escape. Drive each dialog by keyboard to its end.
Check: src/renderer/bots/newbot.test.tsx «the focus stays in the window when what had it goes»

## 2026-12-28 · bot-new · 6→7
Class: should-fix · rare · sticks

One that was asked about for a request was still new for the next. What decides «new» is fixed when the request is made.
Check: src/main/bots.test.ts «a bot asked about for one is not taken for the next»

## 2026-12-28 · phone-more · 6→7
Class: blocks · always · sticks

An effect written as an arrow with no braces gives React whatever the call returns as its clean-up. Chrome's `scrollIntoView` returns a promise though its type says nothing, and the page went blank. What stands in for the browser in a test returns what the browser returns.
Check: src/renderer/phone/more.test.tsx «the project picked is in sight»

## 2026-12-28 · phone-more · 6→7
Class: should-fix · always · sticks

A proof that passes in its file and not alone leans on what the others left. A test that goes back in the history first puts something to go back to.
Check: src/renderer/phone/more.test.tsx «more says how each thing is»

## 2026-12-28 · phone-more · 6→7
Class: should-fix · often · sticks

One answer with everything arrives as late as its slowest part, however well each part is held apart in it. What depends on another machine is asked for by itself.
Check: src/main/phone/ops.test.ts «two phones share one reading, and a cluster that is slow keeps nothing else waiting»

## 2026-12-28 · chat-events · 6→7
Class: should-fix · sometimes · sticks

A state has more shapes than the one the test gives. A wait that asks nothing, the reminder, hid the only button of the card. List every way a value can be there before writing «if it is there».
Check: src/renderer/phone/phone.test.tsx «what happened in a conversation is said on the phone»

## 2026-12-28 · chat-events · 6→7
Class: should-fix · rare · sticks

What hides a private path runs before what cuts the text, or looks at the end of it too: half a path is still a path, and no longer matches.
Check: src/main/phone/ops.test.ts «what happened goes to the phone without where the work is»

## 2026-12-28 · chat-events · 6→7
Class: nit · sometimes · self-heals

What is sent and comes back as another kind of thing is never matched. Go through each kind of text that the box takes and how the conversation gives it back.
Check: src/renderer/phone/phone.test.tsx «what happened in a conversation is said on the phone»

## 2026-12-28 · ci-green · 6→7
Class: should-fix · rare · sticks

A rule that looks at the first of something is hidden by a harmless one before it. Go through all of them, and compare a rewrite with the old one over many random inputs.
Check: src/main/permission.test.ts «a long command is judged at once»

## 2026-12-28 · ci-green · 6→7
Class: should-fix · rare · self-heals

A limit of time is proved with the pieces together, not only each one repeated: two loops, one inside the other, only show with both long.
Check: src/main/permission.test.ts «a long command is judged at once»

## 2026-12-28 · ci-green · 6→7
Class: nit · rare · sticks

A criterion that lists three ways is proved by three calls, though one function serves them all.
Check: src/main/tmux.test.ts «a Mac with no terminal free for a moment is asked again»

## 2026-12-28 · ci-green · 6→7
Class: should-fix · always · sticks

Requests were merged for days without looking at GitHub's checks, which were red each time. Green here is not green there: whoever merges waits for both.
Check: none — `main` is not protected; protecting it is a setting of the repo

## 2026-12-28 · pods-logs · 6→7
Class: should-fix · sometimes · sticks

In a regular expression `.` leaves out `\r`, so with `$` after it a line that ends as Windows does is no line at all, and it was lost without a word. What others wrote is tried with their endings.
Check: src/main/podlogs.test.ts «what a service said in order»

## 2026-12-29 · slow-git · 6→7
Class: should-fix · rare · sticks

A cache that keeps a promise keeps its failure. Once a read can reject, keep the answer, not the read, or take a rejected one out.
Check: src/main/reads.test.ts «a listing of a closed box that took too long is asked again»

## 2026-12-29 · slow-git · 6→7
Class: should-fix · rare · sticks

A new error goes through every catch below its handler: one written for another failure gives it that failure's name, and the person reads a false reason.
Check: src/main/reads.test.ts «a slow list of ignored files is not said as ignored files»

## 2026-12-29 · slow-git · 6→7
Class: should-fix · rare · sticks

A process that is stopped is told how: SIGKILL leaves git's locks behind, so every limit on a git says its signal, and the test reads it.
Check: src/main/reads.test.ts «commits that take too long to read are said as unread»

## 2026-12-29 · slow-git · 6→7
Class: should-fix · rare · sticks

What many wait for is made under the strictest of their limits, never under whoever came first.
Check: src/main/reads.test.ts «a watch is armed under the limit whoever opens it»

## 2026-12-29 · slow-git · 6→7
Class: should-fix · rare · sticks

A chain that runs one after another is stopped by its first read with no limit: look at what runs before the limited part, not only inside it.
Check: src/main/reads.test.ts «a default branch that takes too long to read ends the sweep for that work»

## 2026-12-29 · slow-git · 6→7
Class: should-fix · sometimes · self-heals

A read fails in two ways, a rejection and an answer that says error: what holds for one is proved for the other.
Check: src/renderer/flow/newtests.test.ts «a list on screen outlives an answer that git could not give»

## 2026-12-29 · slow-git · 6→7
Class: should-fix · rare · sticks

A limit added to shared code reaches its presses too: follow every caller to the button, and see it says why and can be pressed again.
Check: src/renderer/qa-publish.test.ts «a press that git did not answer says so and can be pressed again»

## 2026-12-29 · slow-git · 6→7
Class: should-fix · rare · sticks

Seen in the app and in no test: with a git that hangs, each look at its work left three more processes for ever. A read on selecting is asked over and over too: count the processes alive, not only the ones of the timers.
Check: src/main/reads.test.ts «what is asked each time a work is looked at has a time limit»

## 2026-12-29 · slow-git · 6→7
Class: should-fix · rare · self-heals

An empty string for «git failed» reads on screen as «nothing changed»: a reader that fails throws, and empty means empty.
Check: src/main/flow/changes.test.ts «a diff that git could not give is an error, not a file with no changes»

## 2026-12-29 · stack-sub-tasks · 6→7
Class: should-fix · sometimes · sticks

A new option of a door is offered in the other doors: the MCP shape refuses what it does not list, so what only the window can say no other AI can.
Check: src/main/mcp/door.test.ts «another AI says which pieces build on the one before»

## 2026-12-29 · stack-sub-tasks · 6→7
Class: should-fix · sometimes · sticks

A dependency that every test injects is proved by none: one test builds it as `index.ts` does, with the real names and answers.
Check: src/main/jira/stack.test.ts «what the Board looks at is asked by the names main answers to»

## 2026-12-29 · lessons-debt · 6→7
Class: should-fix · rare · sticks

A second reader of a format (the panel, beside Libretto's own command) took the first `Resolved:` to the end of the text, and the first reader takes the last one and its wrapped lines. Read the other one's code before writing yours, and try each rule of it.
Check: src/main/libretto.test.ts «entries with one heading are told apart by the reason»

## 2026-12-29 · small-things · 6→7
Class: should-fix · rare · self-heals

State moved up to outlive a screen also outlives what used to end it: list what ended it before (an unmount, a new key) and end it on purpose.
Check: src/renderer/context.test.ts «a refusal goes once the work started again or was compacted»

## 2026-12-29 · loose-ends · 6→7
Class: blocks · always · sticks
«Go on» did not come back when the plan refilled: the timer first ran with no time (NaN goes off at once) and set the flag, so setting it again drew nothing. The proof passed only after other tests of its file.
A state that only serves to draw again must change every time.
Check: src/renderer/components/agentcard.test.tsx «a limit offers to go on only once the plan refills»

## 2026-12-29 · loose-ends · 6→7
Class: nit · rare · sticks
Earlier messages pressed from under 80 px of the end sent the view to the end: the distance was rounded to zero for another purpose.
Check: src/renderer/phone/phone.test.tsx «what is seen of a conversation is what it says»

## 2026-12-29 · attacca-default · 6→7
Class: blocker · sometimes · sticks

Changing a default widens every gap that the old default hid: Automatic never asked before a merge and answered release questions by itself, and nobody minded while it was a choice. Look at what the mode did not ask before making it everybody's.
Check: src/main/agent.test.ts «the hook asks before an automatic merge»

## 2026-12-29 · batuta · 6→7
Class: blocks · sometimes · sticks

A test took the rail's buttons once, as soon as one was current, while the person's choices were still being read: with a choice that adds a section, the list was already old. What a wait is for is read again inside the wait.
Check: none — a test that keeps an old list looks like any other; the one that did reads it anew now

## 2026-12-29 · batuta · 6→7
Class: should-fix · always · sticks

«Does what the sidebar's does» was proved by the dialog opening, not by what came after: the project opened was shown in a sidebar that was not on screen. A button that repeats another is proved to its end.
Check: src/renderer/batuta/batuta.test.tsx «a project opened from batuta is seen in work»

## 2026-12-29 · batuta · 6→7
Class: nit · always · self-heals

An empty screen said «Nothing in progress» before the list had been read. Empty and not read yet are told apart.
Check: src/renderer/batuta/batuta.test.tsx «nothing is said until the works are read»

## 2026-12-29 · batuta · 6→7
Class: nit · always · sticks

What was pressed went away with its screen and the focus fell to the page. Who takes a screen away says where the focus goes.
Check: src/renderer/batuta/batuta.test.tsx «a work says what it is doing and opens»

## 2026-12-29 · batuta · 6→7
Class: nit · always · sticks

A new first screen left ⌘1–9 and ⌘↩ doing nothing there: the shortcuts asked for the screen by name. A screen added is looked for in every condition that names another.
Check: src/renderer/batuta/batuta.test.tsx «the shortcuts work from it»

## 2026-12-29 · batuta-bots · 6→7
Class: nit · rare · sticks

What failed with its screen closed was cleared by opening that screen. Something said late is kept with whom it is about, and cleared only by another.
Check: src/renderer/batuta/bots.test.tsx «a message that does not leave says so»

## 2026-12-29 · batuta-say · 6→7
Class: blocks · sometimes · sticks

A message was kept for a subagent that had been cut without an end event, and nobody ever got it. What waits for an event says what happens when the event never comes.
Check: src/main/tell-hook.test.ts «one cut without a word is known by its own log, or by a session older than this one»

## 2026-12-29 · batuta-say · 6→7
Class: should-fix · sometimes · sticks

A choice was dropped because what it depends on had not been read yet, and the message would have gone to another. Not read yet is not «no».
Check: src/renderer/batuta/say.test.tsx «the one pressed is not lost on the way»

## 2026-12-29 · batuta-say · 6→7
Class: should-fix · sometimes · sticks

The text outlived the screen but not whom it was for. What is kept for later is kept whole.
Check: src/renderer/batuta/say.test.tsx «the one pressed is not lost on the way»

## 2026-12-29 · batuta-say · 6→7
Class: should-fix · rare · sticks

A name typed whole chose a longer one that starts like it. An exact match goes before a prefix.
Check: src/renderer/batuta/say.test.tsx «a project of that very name goes before a longer one»

## 2026-12-29 · batuta-say · 6→7
Class: nit · rare · self-heals

An animation with nowhere to run waited and ran late. What ends by its own event is not started where that event cannot come.
Check: src/renderer/batuta/threads.test.tsx «a dot runs once to each that gets it»

## 2026-12-29 · lessons-debt · 6→7
Class: blocker · sometimes · sticks

GitHub went red where the Mac never did: on Linux a pane just born is still in the folder of tmux's server for a moment, and a test looked at once. What another program does on its own time is waited for.
Check: src/main/rules.test.ts «the folder of a pane is waited for»

## 2026-12-29 · stack-sub-tasks · 6→7
Class: should-fix · rare · sticks

With what is its own not known, a work with commits read as finished: «none» and «not known» went down the same path. Not known returns before anything is concluded from it.
Check: src/main/flow/stage.test.ts «a stacked work leaves out the folders it started with»

## 2026-12-29 · stack-sub-tasks · 6→7
Class: should-fix · rare · sticks

A test counted the calls so far as its starting point while one was still on its way: green here, red on GitHub's slower machine. The starting point is the number that has to come, waited for.
Check: none — the count is written in the two tests of src/renderer/inbox/start.test.ts

## 2026-12-29 · slow-git · 6→7
Class: should-fix · rare · sticks

Three tests looked at the window, or went on, before what they waited for was there: green on a fast machine, red on GitHub's. Run on the slow cores (`taskpolicy -b`), three at once, they fail here too, and that is now done before a push.
Check: none — it needs a slow machine; the run is made by hand before each push

## 2026-12-30 · batuta-qa · 6→7
Class: should-fix · sometimes · sticks

«Since the window first saw it» stood for «since it began»: what had ended before the window opened was running for ever. The one that starts a thing says when it started.
Check: src/renderer/batuta/batuta-qa.test.tsx «a QA that ends says how it went»

## 2026-12-30 · batuta-qa · 6→7
Class: should-fix · sometimes · self-heals

An entry was counted as a result, and `untested` is an entry: a run halfway through read as failed.
Check: src/renderer/batuta/batuta-qa.test.tsx «a QA that ends says how it went»

## 2026-12-30 · batuta-qa · 6→7
Class: should-fix · sometimes · sticks

What makes a result old was listened to only while its card was on screen. What has to be seen from any screen is heard where all are.
Check: src/renderer/batuta/batuta-qa.test.tsx «what it knew is there on coming back»

## 2026-12-30 · batuta-proof · 6→7
Class: blocks · always · sticks

A test was renamed for its amended criterion while another criterion cited it by its old name. A name that a spec cites stays: search the specs before renaming.
Check: none — the landing runs `spec-drift --anchors`, that names it

## 2026-12-30 · batuta-proof · 6→7
Class: should-fix · always · sticks

«Two lines at most» was in the CSS and in no test: a promise kept only by the style sheet needs a case that reads it.
Check: src/renderer/batuta/batuta-proof.test.tsx «before code the card says the plan»

## 2026-12-30 · batuta-clash · 6→7
Class: should-fix · sometimes · sticks

A button that writes in a box with one target also moves the target: what it had written for the first work would have gone to the second.
Check: src/renderer/batuta/batuta-clash.test.tsx «its message waits in the box»

## 2026-12-30 · batuta-clash · 6→7
Class: nit · rare · sticks

An order asked in both directions said «after» twice when each came from the other. What cannot be decided falls to the next rule.
Check: src/renderer/batuta/order.test.ts «the one further on goes first»

## 2026-12-30 · batuta-plan · 6→7
Class: should-fix · sometimes · sticks
An entry `./src/a.ts` or `/src/a.ts` of a plan covered nothing, and `"src/a.ts";` neither: a file that the plan named was told as outside it.
Check: src/main/radar.test.ts «an entry of a plan is read as it is written»

## 2026-12-30 · batuta-plan · 6→7
Class: should-fix · sometimes · sticks
Git lists a repository inside the work as `folder/`, and its last segment is empty: the card said «It leaves its plan:» and nothing else.
Check: src/main/radar.test.ts «an entry of a plan is read as it is written»

## 2026-12-30 · batuta-plan · 6→7
Class: should-fix · rare · sticks
A glob from a document went as it came to `path.matchesGlob`: `a{1..3000000}` held main for 27 s, and one over 65,536 characters threw and took the radar with it. What a document says is bounded before it is a pattern.
Check: src/main/radar.test.ts «an entry of a plan is read as it is written»

## 2026-12-30 · batuta-heard · 6→7
Class: should-fix · rare · sticks
The key of a line made of its words was the same for two alike within one second, with another between. A key made of what is written counts its repeats.
Check: src/renderer/batuta/batuta-heard.test.tsx «it follows what is said only from the end»

## 2026-12-30 · batuta-heard · 6→7
Class: nit · rare · sticks
A panel that closes by itself takes the focus with it: only the ways to close it that a person presses gave it back.
Check: src/renderer/batuta/batuta-heard.test.tsx «what matters opens beside the bots»

## 2026-12-30 · batuta-heard · 6→7
Class: nit · rare · self-heals
Escape on the button of a panel that is not open closed the one that was.
Check: src/renderer/batuta/batuta-heard.test.tsx «what matters opens beside the bots»

## 2026-12-30 · batuta-heard · 6→7
Class: nit · rare · self-heals
A log that is filled at once after being on screen tells everything that was already there. It is quiet until then.
Check: src/renderer/batuta/batuta-heard.test.tsx «it follows what is said only from the end»

## 2026-12-30 · empty-screens · 6→7
Class: should-fix · sometimes · sticks

Notices with a filter whose last notice went was a page with nothing: the block asks for an empty feed, and nobody looked after an empty filter. The filter now goes back to «All».
Check: src/renderer/notices/notices.test.ts «an empty feed says what will arrive and hides its controls»

## 2026-12-30 · empty-screens · 6→7
Class: should-fix · rare · sticks

QA and Libretto said there was nothing when the list was still unread or its file damaged: `[]` meant both. «Not known» is now apart from «none».
Check: src/renderer/qa-list.test.ts «qa does not say there is no work before it knows»

## 2026-12-30 · empty-screens · 6→7
Class: nit · rare · self-heals

Notices flashed its empty block before the first reading, for the same reason.
Check: src/renderer/notices/notices.test.ts «an empty feed is not told before it is read»

## 2026-12-30 · empty-screens · 6→7
Class: nit · always · sticks

The user map kept the old width after the breakpoint moved. Corrected.
Check: none — a number in prose

## 2026-12-30 · automations-list · 6→7
Class: should-fix · rare · sticks

The one just saved was guessed as «the first that was not there before»: with another AI making one meanwhile, the wrong one was chosen. `save` now says which it made.
Check: src/renderer/automations/automations-list.test.tsx «it opens on the one with something to look at»

## 2026-12-30 · automations-list · 6→7
Class: nit · sometimes · sticks

In a narrow window what was pressed opened under the list, out of sight, and a long one left the next half read. It is brought in sight and read from its top.
Check: src/renderer/automations/automations-list.test.tsx «without a sidebar the list is over it»

## 2026-12-30 · clean-disk · 6→7
Class: should-fix · sometimes · self-heals

A list of commands typed from memory misses the aliases. Take it from the tool's own list, and say what a process that never ends counts as.
Check: src/main/automations-disk.test.ts «every way of installing holds the package caches»

## 2026-12-30 · clean-disk · 6→7
Class: should-fix · sometimes · self-heals

A stamp that every save moves is not the last run. Count from what the criterion names.
Check: src/main/automations.test.ts «the days are counted from its last run»

## 2026-12-30 · clean-disk · 6→7
Class: should-fix · rare · sticks

What shares a folder is found by reading every way of naming it, and one that cannot be read is a no, not a skip.
Check: src/main/automations-disk.test.ts «a folder that another ini names is not offered»

## 2026-12-30 · clean-disk · 6→7
Class: should-fix · rare · sticks

A permission asked before the change is queued is asked of a state that may be gone. Ask and change in one step.
Check: src/main/automations.test.ts «who is outside is refused as the change is made»

## 2026-12-30 · clean-disk · 6→7
Class: should-fix · rare · sticks

What allows something that cannot be undone is checked when it starts, not when it joins the queue.
Check: src/main/automations-disk.test.ts «one turned off while it waits its turn deletes nothing»

## 2026-12-30 · clean-disk · 6→7
Class: should-fix · rare · sticks

A lock is let go only after what the next one reads is written.
Check: src/main/automations-disk.test.ts «what was freed is kept before another press is heard»

## 2026-12-30 · clean-disk · 6→7
Class: should-fix · rare · sticks

A delete in several steps can stop between any two: keep what says it was ours until the last one.
Check: src/main/automations-disk.test.ts «a delete cut halfway is offered again»

## 2026-12-30 · clean-disk · 6→7
Class: should-fix · rare · self-heals

Something that destroys is written down before it starts, or a restart takes it for untouched.
Check: src/main/automations-disk.test.ts «closed while deleting, it says so and offers nothing»

## 2026-12-30 · clean-disk · 6→7
Class: nit · sometimes · self-heals

A lock that main holds is said by main: a flag in a component is lost when the screen is left.
Check: src/renderer/automations/automations-disk.test.tsx «the button waits while anything is being deleted»

## 2026-12-30 · clean-disk · 6→7
Class: should-fix · sometimes · self-heals

A folder is not a disk. Ask the system what is mounted, and of what type, before asking each one something.
Check: src/main/automations-disk.test.ts «only a disk that can hold snapshots is asked»

## 2026-12-30 · forge-tabs · 6→7
Class: should-fix · sometimes · sticks

A button that goes away when pressed took the keyboard focus with it: the person was back at the top of the window. Whoever removes the pressed control says where the focus goes.
Check: src/renderer/mr/mr-forges.test.tsx «the person says which one it opens on»

## 2026-12-30 · forge-tabs · 6→7
Class: nit · always · sticks

A button read «GitHub Connect» and was named «Connect GitHub»: a name given apart must hold the words on screen in their order, or voice control does not find it. Without the label it does.
Check: src/renderer/mr/mr-forges.test.tsx «the forge that is missing is connected from here»

## 2026-12-30 · forge-tabs · 6→7
Class: nit · rare · self-heals

With one forge failed, the empty sections of the healthy one said nothing at all.
Check: src/renderer/mr/mr-forges.test.tsx «each forge can be seen alone»

## 2026-12-30 · batuta-sketch · 6→7
Class: should-fix · sometimes · sticks

A side given by `:nth-child` starts again in each list: several works of one subagent each had every card on the left.
Check: src/renderer/batuta/batuta.test.tsx «each one that works stands on its own»

## 2026-12-30 · batuta-sketch · 6→7
Class: should-fix · sometimes · sticks

A style that made the options small hid the descriptions of those not recommended: what is needed to choose is never what is hidden.
Check: none — jsdom draws nothing; seen in the photo of a question with descriptions

## 2026-12-30 · batuta-sketch · 6→7
Class: should-fix · sometimes · sticks

The thread took the first wait of the column and the dot the worst one, so they had two colours for one project.
Check: src/renderer/batuta/threads.test.tsx «a thread goes on to each small card»

## 2026-12-30 · batuta-sketch · 6→7
Class: should-fix · sometimes · sticks

A line cut to one row lost its end, that was where it said who goes first.
Check: none — jsdom draws nothing; the line wraps

## 2026-12-30 · batuta-sketch · 6→7
Class: should-fix · sometimes · self-heals

What is watched for its size was listed once per project, so what a project gained later was not.
Check: src/renderer/batuta/threads.test.tsx «what a project gains is watched too»

## 2026-12-30 · batuta-sketch · 6→7
Class: nit · sometimes · sticks

A row that may not wrap is wider than a column of 150 px.
Check: none — jsdom draws nothing; the row wraps

## 2026-12-30 · batuta-sketch · 6→7
Class: nit · always · sticks

With the digits hidden, the tick of the answer pressed went too, for it lives in the same element.
Check: none — jsdom draws nothing; the tick is left out of the rule

## 2026-12-30 · batuta-talk · 6→7
Class: should-fix · sometimes · sticks

A tool that answers without an error may have done nothing yet: a message waiting for the person's yes was drawn as told.
Check: src/main/activity.test.ts «what one agent tells another leaves a line»

## 2026-12-30 · batuta-talk · 6→7
Class: should-fix · sometimes · self-heals

The gap between two columns was counted from the side of the card, and a card may be well inside its column: the line went over the words.
Check: src/renderer/batuta/talks.test.tsx «a dashed line goes from one to the other»

## 2026-12-30 · batuta-talk · 6→7
Class: should-fix · sometimes · self-heals

A curve that goes out and back reaches three quarters of its bend, more than the room there was beside the column.
Check: src/renderer/batuta/talks.test.tsx «a dashed line goes from one to the other»

## 2026-12-30 · batuta-talk · 6→7
Class: should-fix · sometimes · self-heals

The key of what was already seen left out to whom, and the same words to two at once were one.
Check: src/renderer/batuta/talks.test.tsx «what an agent tells another is seen for a while»

## 2026-12-30 · batuta-talk · 6→7
Class: should-fix · rare · self-heals

The test pushed the lines oldest first, and main sends them newest first: it kept the wrong four and the test was green.
Check: src/renderer/batuta/talks.test.tsx «what an agent tells another is seen for a while»

## 2026-12-30 · batuta-talk · 6→7
Class: should-fix · always · sticks

A rule for less motion with fewer classes than the one it undoes does nothing, and a test that reads its text does not see it.
Check: src/renderer/batuta/talks.test.tsx «a dashed line goes from one to the other»

## 2026-12-30 · batuta-talk · 6→7
Class: should-fix · sometimes · self-heals

Something hidden with `position: absolute` in a box that is not positioned makes the box outside scroll.
Check: none — jsdom has no layout; `.bt-col` is positioned and says why

## 2026-12-30 · batuta-talk · 6→7
Class: nit · always · sticks

Three comments cited the criterion next to theirs.
Check: none — a reading; the numbers were moved after the code was written

## 2026-12-30 · batuta-talk · 6→7
Class: should-fix · sometimes · sticks

What is dragged was saved from the last render, and the last move and the letting go come before the next one: the width kept was an old one.
Check: src/renderer/batuta/grip.test.tsx «a project is made wider by dragging and stays so»

## 2026-12-30 · batuta-talk · 6→7
Class: should-fix · sometimes · self-heals

That two cards are in one column was told by whether one is over the other, and a wide column leaves them apart.
Check: src/renderer/batuta/talks.test.tsx «a dashed line goes from one to the other»

## 2026-12-30 · batuta-talk · 6→7
Class: should-fix · sometimes · self-heals

Who had just told something and finished was looked for among those that run, and its words went to another card.
Check: src/renderer/batuta/talks.test.tsx «what an agent tells another is seen for a while»

## 2026-12-30 · batuta-talk · 6→7
Class: should-fix · always · self-heals

The faintest colour is for lines: a name in it was at 1.5 to 1.
Check: none — jsdom draws nothing; measured in Chrome

## 2026-12-30 · batuta-talk · 6→7
Class: nit · sometimes · sticks

The least that a column could be dragged to was more than the least it can have, and narrowing it made it wider.
Check: src/main/ui.test.ts «keeps how wide each project of Batuta was left»

## 2026-12-30 · batuta-touch · 6→7
Class: blocks · sometimes · sticks

«Any other key gives the digits back their meaning» counted Shift and ⌘, that somebody presses on the way to the next digit: a permission could be granted by mistake. A rule about «any other key» names the modifiers.

Check: src/renderer/batuta/touch.test.tsx «a number goes to what each one asks»

## 2026-12-30 · batuta-touch · 6→7
Class: blocks · sometimes · sticks

An error was said under its row, and the action that failed halfway took the row away with it. What says an error outlives what it is about.

Check: src/renderer/batuta/touch.test.tsx «with nothing going on a task has where to be left, and what fails once it runs is said»

## 2026-12-30 · batuta-touch · 6→7
Class: should-fix · sometimes · self-heals

One flag for «the held one» with several that can be held, and by the pointer and the focus at once. What several can hold is counted for each and by whom.

Check: src/renderer/batuta/touch.test.tsx «each message is held by itself, for as long as anything looks at it»

## 2026-12-30 · files-card · 6→7
Class: should-fix · always · sticks

A box opened from another screen came without the focus: the tests saw the box, and only typing in the real app showed the words lost. Where a press leads to writing, the test looks at where the focus is.

Check: src/renderer/code/asks.test.tsx «a line come to with its box open is written at once»

## 2026-12-30 · files-card · 6→7
Class: should-fix · sometimes · sticks

Why there is nothing to show was told for a binary, a large and a lost file, and not for an empty one. A list of reasons ends in the plain «there is nothing in it».

Check: src/renderer/chat/seen.test.tsx «a file of a turn unfolds its change»

## 2026-12-30 · last-names · 7→6
Class: should-fix · always · sticks

«Taken out everywhere» was said after a search that missed a file. A promise about every file is kept by a check that reads every file, not by a list of the places known.

Check: scripts/libretto-own.test.ts «a bundle that still names the other app is refused»

## 2026-12-30 · first-steps · 6→7
Class: should-fix · sometimes · sticks

A dialog that gives way to another kept what was written on the one way back that was tried, and lost it on the others. When a form closes for something else, every way out of that something is a case.

Check: src/renderer/inbox/owntask.test.ts «own task needs a repo»

## 2026-12-30 · room-again · 6→6
Class: blocks · sometimes · sticks

A drive walked every screen without the fake `kubectl` its author usually adds by hand, and Pods asked a real cluster. A guard that each script has to remember is put where they all start.

Check: scripts/cdp-record.test.ts «the fake shell puts the fake claude first»

## 2026-12-30 · room-again · 6→7
Class: nit · rare · sticks

A criterion with two halves had a test for one: deleting the rule of the colour left it green. Each half of a sentence is deleted once to see its test fail.

Check: src/renderer/look.test.ts «a project without Libretto is read, and «Copiar» can be pressed»

## 2026-12-30 · baton · 6→7
Class: should-fix · sometimes · sticks
Two works of one project were taken for two projects, since only their ids were compared.
Check: src/renderer/batuta/talks.test.tsx «a dashed line goes from one to the other»

## 2026-12-30 · baton · 6→7
Class: nit · sometimes · self-heals
What had stopped moving fell on top of what stood in the same place.
Check: src/renderer/batuta/talks.test.tsx «what two tell each other stands one under the other, and none moves»

## 2026-12-30 · baton · 6→7
Class: nit · rare · self-heals
How a message leaves was told from how many dots there were, and not from the message.
Check: src/renderer/batuta/threads.test.tsx «the baton points at whom it is written to»

## 2026-12-30 · baton · 6→7
Class: nit · always · sticks
The drawn trace did not pass where the tip of the baton did at its lowest.
Check: none — a drawing against an animation; it is looked at in the video

## 2026-12-30 · dock · 6→7
Class: blocks · sometimes · sticks

A close asked from outside, from another section, was lost: an effect that shut the drawer on every change of section also ran on the way into Work. An effect that resets says on which change, not on any.

Check: src/renderer/dock/dock.test.tsx «a close asked from outside opens the projects»

## 2026-12-30 · dock · 6→7
Class: blocks · sometimes · sticks

With no works the only button to the projects went with their list. What opens the way to the first one cannot live inside a list that may be empty.

Check: src/renderer/dock/dock.test.tsx «without works the projects are still there»

## 2026-12-30 · dock · 6→7
Class: should-fix · sometimes · sticks

The drawer closed only for a work chosen inside it. What closes on choosing goes in the choosing, not in one of its callers.

Check: src/renderer/dock/dock.test.tsx «choosing a work anywhere closes the projects»

## 2026-12-30 · dock · 6→7
Class: should-fix · sometimes · sticks

The title bar counted by the state of the agent and the cards by their mark, so both said «to review» of different works. Two places that say the same word count with the same function.

Check: src/renderer/dock/dock.test.tsx «the title bar says who waits»

## 2026-12-30 · dock · 6→7
Class: should-fix · sometimes · sticks

Tools laid over a centred row took no room from it, so a long row went under them. What is placed over a row takes its width from that row.

Check: none — jsdom has no layout; the drive photographs it with five tabs

## 2026-12-30 · dock · 6→7
Class: nit · always · sticks

Hiding a header hid the only place that said auto, model and review. Before hiding a line, each thing it says is given another place.

Check: src/renderer/dock/works.test.tsx «the open one says how it was started»

## 2026-12-30 · dock-qa · 6→7
Class: should-fix · sometimes · sticks
An ask that replaces what runs stopped it before knowing whether the new one could start: check everything that can refuse first, end the old one last.
Check: src/main/qa.test.ts «a test opens only the places asked for»

## 2026-12-30 · dock-qa · 6→7
Class: should-fix · sometimes · sticks
A screen rebuilt from another's piece lost what the old one did by itself: one that passes tried again, the box with the fix, the filter by project.
Check: src/renderer/dock/qa.test.tsx «what keeps a test from starting is said with its fix»

## 2026-12-30 · own · 6→7
Class: blocks · sometimes · sticks
Wearing a ready look cleared the words the person had written, because a look was "everything they chose". What is kept with a name says what it is made of (`lookOf`), and what a person writes is never in it.
Check: src/renderer/settings/personal.test.tsx «a style is saved, worn, taken away and gone back from»

## 2026-12-30 · chat-write · 6→7
Class: should-fix · sometimes · sticks
The arrows took a typed "ok" for one brought back, because they compared words and not where they came from. Whether something came from the history is remembered, not guessed from its text.
Check: src/renderer/chat/recall.test.tsx «the arrow up brings back what was said»

## 2026-12-30 · model-version · 6→7
Class: nit · sometimes · sticks
The header and the finished row went on printing the value itself, "claude-opus-5-5": giving a value a name reached the places where it is chosen and not the ones where it is only shown. The change looks for every reader of the value, not for its pickers.
Check: src/renderer/workheader.test.ts «the work header names the repo and model, never claude»

## 2026-12-30 · bot-templates · 6→7
Class: blocks · rare · sticks
A 409 was read as "it has its own", when it can be our own write whose answer was lost: what is there is read and compared before anything is given up.
Check: src/main/bots.test.ts «the routine is not lost with the answer to its instructions, nor made twice by two at once»

## 2026-12-30 · bot-templates · 6→7
Class: should-fix · rare · sticks
What may be sent only once was read, waited on and then removed, so two at once both sent it. It is taken in one step, and only who took it sends it.
Check: src/main/bots.test.ts «the routine is not lost with the answer to its instructions, nor made twice by two at once»

## 2026-12-30 · bot-templates · 6→7
Class: should-fix · rare · sticks
Something asked for was dropped with no word: each way of not doing it says so.
Check: src/main/bots.test.ts «the routine comes with the new bot, once»

## 2026-12-30 · bot-templates · 6→7
Class: should-fix · sometimes · sticks
Pressing the template already in the form began it again, and the switch and the label written were lost: only two of its fields were compared.
Check: src/renderer/bots/templates.test.tsx «going back to the same template keeps the whole form»

## 2026-12-30 · bot-templates · 6→7
Class: should-fix · sometimes · sticks
Escape in a question inside a dialog closed the whole dialog: the question takes the key for itself.
Check: src/renderer/bots/templates.test.tsx «escape says no to the question, and only that»

## 2026-12-30 · batuta-sheet · 6→7
Class: should-fix · sometimes · self-heals
A button moved to another component lost the data kept for when the other side is quiet: what a panel keeps goes with its button.
Check: src/renderer/batuta/bots.test.tsx «with the dock the bots are once and talk inside batuta»

## 2026-12-31 · first-day · 6→7
Class: should-fix · sometimes · sticks
A `nowrap` on a box that holds its own popover is inherited by it: it goes on the button.
Check: src/renderer/look.test.ts «the notice of missing tools is one line»

## 2026-12-31 · first-day · 6→7
Class: should-fix · always · sticks
A grid given a minimum height spreads its rows over it: `align-content: start` goes with it.
Check: src/renderer/pods/services.test.tsx «a search comes to the top»

## 2026-12-31 · first-day · 6→7
Class: should-fix · rare · sticks
What brings a card into sight has to look above as well as below: another may be the first by then.
Check: src/renderer/batuta/sight.test.tsx «what grows under it does not hide it again»

## 2026-12-31 · first-day · 6→7
Class: nit · sometimes · self-heals
The step of a tour that was left stayed set for the next one.
Check: src/renderer/tour/dock-tour.test.tsx «the tour of the dock opens the panel it tells about»

## 2026-12-31 · auto-week · 6→7
Class: should-fix · rare · sticks
A walk over days until a moment never ends when that moment, or its step, comes damaged from a file: ask that they are numbers in order before walking.
Check: src/preload/automation-times.test.ts «the times of a week»

## 2026-12-31 · auto-week · 6→7
Class: should-fix · always · sticks
Buttons drawn in one of two places by turns lose the focus of who pressed them: it goes with them.
Check: src/renderer/automations/week.test.tsx «with the dock it opens on the week»

## 2026-12-31 · auto-week · 6→7
Class: should-fix · always · sticks
A test that something came in sight counted the call of another effect: clear the spy, and press what only one of them answers.
Check: src/renderer/automations/week.test.tsx «what is pressed shows below»

## 2026-12-31 · auto-week · 6→7
Class: nit · sometimes · self-heals
A clock read once a minute and a list that comes at once say two things of the same run: the clock is read again with the list.
Check: none — it lasts a minute at most

## 2026-12-31 · auto-week · 6→7
Class: blocks · always · sticks
A `Proof:` named a test nobody had written.
Check: src/main/rules.test.ts «every proof names a test that exists»

## 2026-12-31 · notices-diary · 6→7
Class: blocks · sometimes · sticks
The card of a question with several choices asks to write below: where there is no box, it is not shown.
Check: src/renderer/notices/diary.test.tsx «a question is answered in the diary»

## 2026-12-31 · skill-factory · 6→7
Class: should-fix · sometimes · sticks
A list that shows its first few and orders them by state hides the very one just changed, and the focus with it: the last pressed stays in sight.
Check: src/renderer/skills/factory.test.tsx «one turned off comes unplugged in its place»

## 2026-12-31 · skill-factory · 6→7
Class: should-fix · sometimes · sticks
`?.focus()` on what a new view does not draw drops the focus in silence: each view says where it goes.
Check: src/renderer/skills/factory.test.tsx «one turned off comes unplugged in its place»

## 2026-12-31 · skill-factory · 6→7
Class: should-fix · always · sticks
A button that opens a work from another section goes away with it: the focus goes to the box of the work, as from Batuta.
Check: src/renderer/skills/factory.test.tsx «the works are in the step they are at»

## 2026-12-31 · skill-factory · 6→7
Class: nit · sometimes · sticks
A margin does not part two words for who listens: a space does.
Check: src/renderer/skills/factory.test.tsx «each step has what helps in it»

## 2026-12-31 · skill-pieces · 6→7
Class: blocks · always · sticks
A dialog that takes the focus gives it back to what was pressed; a test that the element is still there does not prove it has the focus.
Check: src/renderer/skills/factory.test.tsx «a switch in the list unplugs it in its piece»

## 2026-12-31 · skill-pieces · 6→7
Class: should-fix · always · sticks
The number that orders by state is not the one that says the state: «Name only» goes among those on, and is not on.
Check: src/renderer/skills/factory.test.tsx «each step has what helps in it»

## 2026-12-31 · skill-pieces · 6→7
Class: should-fix · sometimes · sticks
What moves to another section is another button: on closing, look for it again by its name.
Check: src/renderer/skills/factory.test.tsx «its step is chosen by hand»

## 2026-12-31 · skill-pieces · 6→7
Class: should-fix · always · sticks
A promise at any width was drawn only in the wide one.
Check: src/renderer/look.test.ts «the pieces go in rows and the list below when narrow»

## 2026-12-31 · skill-pieces · 6→7
Class: should-fix · always · sticks
A second list of the same rows brings the keys of the first: the arrows, not only «/».
Check: src/renderer/skills/factory.test.tsx «the search of the list»

## 2026-12-31 · skill-pieces · 6→7
Class: should-fix · sometimes · sticks
A path makes no id: with a space in it, `aria-describedby` points at nothing.
Check: src/renderer/skills/factory.test.tsx «the search of the list»

## 2026-12-31 · skill-pieces · 6→7
Class: should-fix · sometimes · sticks
A plugin may be on only in one repo: the first time the repo is shown, it is not new.
Check: src/renderer/skills/factory.test.tsx «the first time none is new»

## 2026-12-31 · skill-pieces · 6→7
Class: nit · rare · sticks
A race is proved with something that runs the effect again while the answer is on its way, not by the answer alone.
Check: src/renderer/skills/factory.test.tsx «the first time none is new»

## 2026-12-31 · chat-reading · 6→7
Class: should-fix · often · self-heals
What hides the steps that ended asks the state of the agent whether they ended, not the effect that says something is arriving.
Check: src/renderer/chat/matters.test.tsx «a stretch that has not ended stays»

## 2026-12-31 · chat-reading · 6→7
Class: should-fix · rare · sticks
A name taken from what the person wrote needs one for when they wrote nothing: a picture alone has no words.
Check: src/renderer/chat/marks.test.tsx «the rail has what the person said»

## 2026-12-31 · chat-reading · 6→7
Class: nit · rare · self-heals
The pointer and the keyboard's focus are two reasons to show a card: each with its own state, or leaving one takes the card from the other.
Check: src/renderer/chat/marks.test.tsx «a mark brings its message»

## 2026-12-31 · chat-reading · 6→7
Class: nit · often · sticks
A row of marks is a row of buttons: 24 px each while there is room.
Check: none — a size in the styles, seen in the photos

## 2026-12-31 · chat-reading · 6→7
Class: nit · rare · sticks
Hiding what a turn did hides its heading too, or a name is left over nothing.
Check: src/renderer/chat/matters.test.tsx «a stretch that has not ended stays»

## 2026-12-31 · chat-reading · 6→7
Class: nit · rare · self-heals
What follows the scroll follows the size of what scrolls too: a step unfolded moves everything and nobody scrolls.
Check: src/renderer/chat/marks.test.tsx «a mark brings its message»

## 2026-12-31 · chat-figures · 6→7
Class: blocks · rare · sticks
A page kept from calls between browsers had them back in a frame inside a shadow root, which a `MutationObserver` of the document does not see. What must not be made is refused where it is written (`trustedTypes`), not looked for afterwards.
Check: src/main/trial.test.ts «a page is served with nothing but itself»

## 2026-12-31 · chat-figures · 6→7
Class: should-fix · sometimes · sticks
A link that skipped a box ran in a straight line under it, over the other links: it was there and nobody could see it. A drawing is tested with two things that would share a place.
Check: src/renderer/chat/diagram.test.ts «a link that would be under a box or under another goes round too»

## 2026-12-31 · chat-figures · 6→7
Class: should-fix · sometimes · sticks
Two links between the same two boxes were one on the other, and a test had it written as right.
Check: src/renderer/chat/diagram.test.ts «a link that would be under a box or under another goes round too»

## 2026-12-31 · chat-figures · 6→7
Class: should-fix · sometimes · sticks
The label of a link from a box to itself fell to the left of the drawing, where no scroll reaches.
Check: src/renderer/chat/diagram.test.ts «a link that closes a loop goes round»

## 2026-12-31 · chat-figures · 6→7
Class: should-fix · always · sticks
A button that changes what is seen took itself away and the focus with it, on the way back only. Both ways are walked with the keyboard.
Check: src/renderer/chat/figures.test.tsx «a diagram is made large and shows its text»

## 2026-12-31 · chat-figures · 6→7
Class: should-fix · sometimes · sticks
What is said of a drawing came from its links, and a box with none was never said.
Check: src/renderer/chat/figures.test.tsx «a flowchart is drawn»

## 2026-12-31 · chat-figures · 6→7
Class: should-fix · rare · sticks
The tests put by hand the context that allows a page to be tried; that the chat gives it was not tested.
Check: src/renderer/chat/figures.test.tsx «only the agent's pages can be tried in the chat»

## 2026-12-31 · chat-figures · 6→7
Class: nit · rare · sticks
A line was left out because it began with a word for styles, though it was a link from a box of that name.
Check: src/renderer/chat/diagram.test.ts «a flowchart is read with its boxes and its links»

## 2026-12-31 · chat-figures · 6→7
Class: nit · rare · sticks
`\s*x\s*` in a replacement of a long run of spaces takes the square of its length. Spaces are joined apart.
Check: none — a time cannot be tested without being fragile

## 2026-12-31 · chat-naming · 6→7
Class: blocks · always · sticks
The focus was given back while the modal dialog was still there: a browser refuses it, jsdom does not, and the test was green.
Check: src/renderer/draw.test.tsx «a line is drawn over a photo and undone»

## 2026-12-31 · chat-naming · 6→7
Class: should-fix · rare · sticks
The menu's shortcuts reach the window under a native modal dialog, and leaving the work threw away what was drawn in it.
Check: src/renderer/draw.test.tsx «a line is drawn over a photo and undone»

## 2026-12-31 · chat-goes-on · 6→7
Class: should-fix · sometimes · sticks
What a hook writes in a file was read again only when the chat or the state changed, and the hook writes after both. What nobody announces is read every little while.
Check: src/renderer/chat/goeson.test.tsx «what runs in the background is listed and can be asked to stop»

## 2026-12-31 · chat-goes-on · 6→7
Class: should-fix · sometimes · self-heals
The chat promised that Claude Code goes on by itself in a work whose session was gone. A promise about a process is made only while there is one.
Check: src/renderer/chat/goeson.test.tsx «a used up plan says when it goes on and offers another model»

## 2026-12-31 · chat-goes-on · 6→7
Class: nit · rare · sticks
An error kept in a component that draws nothing for a while came back with the next goal: what was refused is kept with what it was of.
Check: src/renderer/chat/goeson.test.tsx «the goal stands over the box until it is removed»

## 2026-12-31 · chat-goes-on · 6→7
Class: nit · sometimes · sticks
Rows with the same button had the same name for a screen reader: each is described by its row's text.
Check: src/renderer/chat/goeson.test.tsx «what runs in the background is listed and can be asked to stop»

## 2026-12-31 · chat-asks-you · 6→7
Class: should-fix · rare · sticks
After an answer that takes its time the box of the work was looked for with a `!`; another work was seen by then, and the message never left.
Check: src/renderer/chat/asks.test.tsx «the agent is told how to read it and never the key»

## 2026-12-31 · chat-asks-you · 6→7
Class: should-fix · sometimes · sticks
The host of an address was cut at its end, which is where it says whose it is: `accounts.google.com.evil.tld` read as Google. An address one has to trust is shown whole.
Check: none — how it wraps is only seen in the app, and it was looked at there

## 2026-12-31 · chat-asks-you · 6→7
Class: should-fix · rare · sticks
What was written while a key was being kept was lost: the words were changed as they were at the press. They are changed as they are when it ends.
Check: src/renderer/chat/asks.test.tsx «a key about to be sent is noticed and can be kept instead»

## 2026-12-31 · chat-asks-you · 6→7
Class: should-fix · sometimes · self-heals
A card over the box came back under an answer that was on its way. Whatever hangs on the last message looks at `answered` too.
Check: src/renderer/chat/asks.test.tsx «a key the agent asks for is given apart from the chat»

## 2026-12-31 · chat-asks-you · 6→7
Class: should-fix · sometimes · self-heals
Fenced code was known only at the start of a line and with its end: inside a list, a quote or never closed it was read as prose.
Check: src/preload/key.test.ts «a key is asked for by its name in a sentence that asks»

## 2026-12-31 · chat-asks-you · 6→7
Class: nit · sometimes · sticks
A button that sends came back before the chat had the line, and could be pressed twice.
Check: src/renderer/chat/asks.test.tsx «a service that asks for a sign-in has its card»

## 2026-12-31 · chat-aside · 6→7
Class: should-fix · sometimes · self-heals
A card put between two boxes broke the rules that joined them with `+`, and nothing failed: they only had to be one after the other, so they say `~`.
Check: src/renderer/quickreplies.test.ts «in a short window the terminal gives way to the card»

## 2026-12-31 · chat-aside · 6→7
Class: should-fix · sometimes · sticks
«Try again» took itself away with the focus on it. What disappears when it is pressed says where the focus goes.
Check: src/renderer/chat/aside.test.tsx «what failed can be asked again»

## 2026-12-31 · chat-aside · 6→7
Class: nit · rare · self-heals
A way out of the box was behind the check of another: with a message on its way the question apart was ignored in silence.
Check: src/renderer/chat/aside.test.tsx «a question apart does not wait for a message on its way»

## 2026-12-31 · chat-aside · 6→7
Class: nit · rare · sticks
Closed with the work stopped, its box cannot take the focus. Accepted: nothing else there takes it either, and the next Tab goes on from the same place.
Check: none — accepted as it is

## 2026-12-31 · chat-asks-you · 6→7
Class: should-fix · sometimes · sticks
A button that floats was placed from the end of the whole chat, and what was added after the conversation came to be under it. It is placed from the end of what it floats over.
Check: none — how things overlap is only seen in the app, and it was looked at there

## 2026-12-31 · chat-asks-you · 6→7
Class: should-fix · sometimes · sticks
A label that could shrink to nothing had inside a box that could not: in a narrow window the next button was drawn over it.
Check: none — how it wraps is only seen in the app, and it was looked at there

## 2026-12-31 · chat-aside · 6→7
Class: nit · sometimes · sticks
A note between a title and its buttons gave way until it was four lines of two words in a narrow window. It has a width it does not go under, and the buttons go to the next line.
Check: none — how it wraps is only seen in the app, and it was looked at there
