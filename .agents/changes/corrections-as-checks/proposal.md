# corrections-as-checks

Tracker: none
Targets: workspaces
Durable decisions: the five in Prior decisions below

## The ask, verbatim

> «Implementa esto de los WAS, de las correcciones.» (Pau, 17 dic 2026), after a talk by Lauren (SpaceX AI): every correction becomes an automatic check; prohibit, don't instruct. Brief: inventory every lesson in `.agents/lessons.md` and every hard rule in `CLAUDE.md`; turn each prose-only one that a machine can check into a check; a lesson without a `Check:` line fails the suite; write `.agents/user-map.md` with a test that keeps it in step with the code; prove it with terminal videos.

## Decision log

### Session 2026-12-17
- Q: What does a lesson's link look like? → A: one line right under the paragraph, `Check: <path> «<test name>»` (several joined by ` · `), `Check: <path>` for a hook, lint rule or code refusal, or `Check: none — <why>`; the suite fails on a lesson with no line, two lines, a path that is not a file or a name that is not verbatim in it (assumed: a link that is only checked for shape rots as tests get renamed).
- Q: The 282 old lessons? → A: every one gets its line now; most are one-off bug fixes whose regression test already exists, the rest are `none` with the reason (a reviewer's judgment, a one-off decision, something only a real service shows) (assumed).
- Q: Tests in the pre-commit hook? → A: no: the suite takes minutes under git load; the hook keeps typecheck and lint and the gate rule stays as the `if` around the commit (assumed; coordinator: «just note it»).
- Q: The structural fixes in the audit (split `index.ts`, one `Problem` type, `http.ts`, `git.ts`)? → A: out; only ratchets that stop `index.ts` and the bare `{ error: string }` shapes from growing (coordinator).
- Q: The tmux refusal in `run.ts` under vitest? → A: it lives on the unlanded `merged-cleanup` branch (W1209); editing the same function here would conflict, so this change only scans the tests' direct tmux spawns (assumed).
- Q: Colour leaks `index.ts` (window background) and `Terminal.tsx` (xterm theme)? → A: listed by file and value as the only allowed hex in TS: main paints the window before any CSS exists, and xterm takes plain strings; anything new fails (assumed).
- Q: Push only to pausf/atril? → A: the pre-push hook refuses a network remote that is not `github.com/pausf/atril`, only where the private work-identifier list exists (Pau's machine); local path remotes pass (assumed: a contributor pushes to their own fork).

### Session 2026-12-17 (cold spec review)
- Q: Do the scans read their own file? → A: no: `src/main/rules.test.ts` names the strings it hunts, so every scan skips it (assumed).
- Q: What is a tmux spawn? → A: a call whose first argument is the literal `'tmux'` followed by an array literal (`('tmux', [`); fakes comparing `cmd === 'tmux'` and tool names are not spawns (assumed).
- Q: Lines of `index.ts`? → A: newline count, as `wc -l` (1106 today) (assumed).
- Q: One change folder only? → A: per branch: parallel changes live on their own branches and worktrees, so a second folder on one branch is a side request riding along (lessons of add-next-up and add-own-tasks) (assumed).
- Q: Case-only twins? → A: two paths whose names without extension differ only by case (the `Assumed.tsx` / `assumed.ts` lesson: one import path, two files on a case-insensitive Mac) (assumed).
- Q: Colours inside `@media` or `@keyframes`? → A: the scan descends into at-rules and judges the innermost rule's selector; today's file has no colour literal outside the token blocks (assumed).
- Q: Does today's JSX pass W1306? → A: yes with the listed exceptions, which are exactly today's 13 hits; "a letter" is a Unicode letter (`\p{L}`) (assumed).
- Q: Commit-msg details? → A: `Generated with … Claude` on one line; lines starting with `#` are ignored; the proof runs a real `git commit` in a temp repo (assumed).
- Q: An ssh host alias for GitHub? → A: refused: Pau's remote uses `github.com`; the remote check sits after the missing-list exit and before the identifier scan (assumed).
- Q: The templated `CmdOrCtrl+${i + 1}`? → A: not a literal; the map writes it `CmdOrCtrl+<n>` and the test reads literal accelerators only; views are every `v === '…'` in renderer files that call `snapshotView()` (assumed).
- Q: A `Proof:` with no file? → A: refused as not «path name»; all 869 existing items parse today (assumed).
- Q: `none - why` with a hyphen? → A: refused: only `none — ` (em dash) (assumed).
- Q: Orphan `scripts/cdp-drive.test.ts`? → A: joins `workspaces`' `Governs:` with the two Markdown files, in the landing commit (assumed).
- Q: (11 nov lesson) a test that forgets its fake `claude`? → A: `test/setup.ts` puts a refusing `claude` first on the suite's `PATH` (W1313) (assumed).

## Outcomes

A correction no longer lives only as prose: each lesson names the test, hook, lint rule or code path that fails if the mistake comes back, or says why nothing can; the hard rules of `CLAUDE.md` that a machine can check are checked; a new lesson without its check, a renamed test still cited by a spec, a screen missing from the user map, a non-conventional or AI-attributed commit message, a push to another remote, a colour outside the tokens, a bare JSX text, a `secrets` folder, an automatic eval, a raw CDP attach, a test on the default tmux server or a drive from a worktree without Electron each fails on its own.

## Scope

**In:** `.agents/lessons.md` (a `Check:` line under each lesson); `.agents/user-map.md` (new); `src/main/rules.test.ts` (new: lessons, proofs, secrets, evals, drives, ratchets); `src/renderer/usermap.test.ts` (new); `src/main/harness.test.ts` (commit-msg, pre-push remote, CLAUDE.md pointer); `.githooks/commit-msg` (new) and `.githooks/pre-push`; `src/preload/i18n.test.ts` (JSX text and label attributes); `src/renderer/theme.test.ts` (colour literals); `scripts/cdp-record.mjs` and its test (Electron present); `test/setup.ts` (W1313); `src/main/workspaces.test.ts` (a test name in double quotes); `src/main/context.test.ts` (one test name that escaped its apostrophe and broke its spec citation); `CLAUDE.md` (user map in the recording recipe, the lessons rule, staying ≤ 7000 bytes); the `Governs:` line of `workspaces` gains `.agents/user-map.md .agents/lessons.md scripts/cdp-drive.test.ts`.
**Out (named):** splitting `index.ts`, a single `Problem` type, `http.ts`, `git.ts`; tests in the pre-commit hook; the `run.ts` tmux refusal (W1209 on `merged-cleanup`); stylelint or new dependencies; Libretto itself (`resources/libretto`, `~/gitrepos/libretto-automata`); `src/main/agent.ts` and the session env.

## Constraints

- No new dependency: scans use `node:fs`, the `typescript` already installed and the `eslint` API.
- Tests use a temp `ATRIL_HOME`, their own tmux socket and temp git repos; never Pau's `~/.atril`, default tmux server or real repos.
- No Claude call; no work identifier in any file (example names shop-web, acme).
- `CLAUDE.md` stays ≤ 7000 bytes (`harness.test.ts`).

## Prior decisions

- (2026-12-17, corrections-as-checks) Every lesson carries one `Check:` line that resolves to a real file and a verbatim test name, or `none — <why>`; the suite refuses anything else.
- (2026-12-17, corrections-as-checks) Every `Proof:` in a spec or change document cites a file that exists and a test name verbatim in it.
- (2026-12-17, corrections-as-checks) `.agents/user-map.md` is the map a drive reads; a test fails when a rail screen, snapshot view or menu shortcut is missing from it.
- (2026-12-17, corrections-as-checks) Ratchets, not refactors: `src/main/index.ts` may not grow past 1106 lines, nor `src/preload/api.ts` past 23 bare `{ error: string }` shapes.
- (2026-12-17, corrections-as-checks) The full suite stays out of the pre-commit hook — ponytail: it takes minutes under git load; the `if` around the commit is the gate.

## Inventory: CLAUDE.md hard rules

| Rule | Before | After |
|---|---|---|
| Only the Libretto flow; change document with EARS + `Proof:` | `libretto land` (landing parts) | + W1301: every `Proof:` resolves to a real test |
| Autonomy: don't ask, mark `(assumed)` | prose only | prose: a behaviour of the session, nothing in the repo sees a question |
| Read specs and lessons before code | prose only | prose: reading leaves no trace; what the lessons forbid is now checked (W1300) |
| Gates before each commit | `.githooks/pre-commit` (typecheck, lint) | same; tests stay out (too slow; decision log) |
| No work identifier in a push | `.githooks/pre-push`, `harness.test.ts` | same |
| Push only to pausf/atril | prose only | W1304 `.githooks/pre-push` |
| No `pnpm build` | `.claude/hooks/no-build.sh`, `harness.test.ts` | same |
| rg/fd/eza/bat, not grep/find/ls/cat | prose only | prose: a guard on the agent's shell would also hit heredocs and scripts; a habit, not a defect in the repo |
| Conventional commits, no AI attribution | prose only | W1303 `.githooks/commit-msg` |
| Never a folder called `secrets`; never read `secrets.bin`; tokens only in main | prose only (eslint main/renderer boundary) | W1307 scan |
| Don't touch real repos, default tmux or `~/.claude.json`; own socket and temp `ATRIL_HOME` in tests | `test/setup.ts` + W42 (`ATRIL_HOME`, `ATRIL_CLAUDE_JSON`) | + W1309 scan of the tests' tmux spawns |
| No automatic Claude calls; never Fable; Sonnet subagents | prose only | W1308 (nothing automatic starts the evals); model choice stays prose: it is the session's, not the repo's |
| Evals by hand only | prose only | W1308 |
| Each landed function driven in the real app + `bocetos` updated | prose only | prose: `bocetos/` is gitignored and local; W1302 keeps the map the drive reads honest |
| Photos only of Atril's window; attach only with `attachVerified` | `cdp.ts` token/port refusals | + W1309 (`connectOverCDP` only in `cdp-drive.mjs`, `screencapture` only with `-l`) |
| Fake `claude` via `SHELL` | `checkFake` in `scripts/cdp-record.mjs` | same |
| New worktree needs Electron installed and rebuilt | prose only | W1310 refusal in `launch` |
| Errors: what happened, what you can't do, one button | prose only | W1311 ratchet on bare `{ error: string }`; the full check waits for one `Problem` type (out) |
| Texts through `t()`/`useT()` | `i18n.test.ts` (keys inside `t()`) | + W1306 bare JSX text and label attributes |
| Colours only as tokens | `theme.test.ts` (contrast) | + W1305 |
| Landing in one commit with the change folder removed | `libretto land` | same |
| `CLAUDE.md` ≤ 7000 bytes | `harness.test.ts` | + W1312 points at the user map |
| A lesson is a correction | prose (`lessons.md`) | W1300 |

The lessons' inventory is the `Check:` line under each of them in `.agents/lessons.md`; their counts and what stays prose are summed up under Review findings at the end of the build.

## Verification criteria

- **W1300** Each `## ` block of `.agents/lessons.md` shall hold exactly one line starting `Check: `, whose value is either `none — ` followed by a reason, or one or more items joined by ` · `, each `<repo path>` optionally followed by ` «<name>»`, where the path is a file in the repo and the name appears verbatim in it; only `none — ` with an em dash counts; any other block shall fail the suite with its header and what is wrong (no check, two checks, no reason, a path that is not a file, a name not in the file).
  Proof: src/main/rules.test.ts every lesson names a check that exists; src/main/rules.test.ts a lesson with no check or a dead one is refused
- **W1301** Every `Proof:` line in `.agents/specs/*/spec.md` and `.agents/changes/*/proposal.md` shall cite, per item joined by `;`, a file that exists and a test name that appears verbatim in it; no `it(`/`test(` name in `src` or `scripts` shall be written with an escaped apostrophe (`\'`).
  Proof: src/main/rules.test.ts every proof names a test that exists; src/main/rules.test.ts no test name escapes an apostrophe
- **W1302** `.agents/user-map.md` shall name in backticks every screen id of `src/renderer/components/Rail.tsx`, every view name compared as `v === '…'` in a renderer file that calls `snapshotView()`, and every literal `accelerator` of `src/main/menu.ts` (the templated `CmdOrCtrl+${i + 1}` is not a literal); a missing one shall fail naming it.
  Proof: src/renderer/usermap.test.ts the user map names every screen, view and shortcut
- **W1303** `.githooks/commit-msg` shall refuse (non-zero, saying why) a message whose first line is not `<type>[(scope)][!]: <text>` with type one of feat fix docs style refactor perf test build ci chore revert merge, unless it starts with git's own `Merge `, `Revert "`, `fixup! ` or `squash! `; and any message holding a `Co-Authored-By:` line or `Generated with` followed by `Claude` on the same line, case-insensitive, ignoring lines that start with `#`; it shall accept the rest, and a real `git commit` shall run it.
  Proof: src/main/harness.test.ts the commit-msg hook refuses a non-conventional or attributed message
- **W1304** Where the private work-identifier list exists, `.githooks/pre-push` shall refuse a push to a remote whose URL is a network URL (`scheme://` or `user@host:`; an ssh host alias counts as not GitHub) and not `github.com` `pausf/atril` (with or without `.git`); local path remotes and `pausf/atril` over https or ssh shall pass.
  Proof: src/main/harness.test.ts the pre-push hook refuses a remote other than pausf/atril
- **W1305** `src/renderer/styles.css` shall hold colour literals (`#hex`, `rgb(`, `rgba(`, `hsl(`, `hsla(`) only inside rules whose innermost selector is `:root` or made only of `[data-theme=…]`/`[data-palette=…]` (at-rules are descended into); non-test `src/**/*.{ts,tsx}` shall hold no `#hex` colour string except `src/main/index.ts` `#fbfbfd` and `src/renderer/components/Terminal.tsx` `#16161a`, `#d1d1d6`.
  Proof: src/renderer/theme.test.ts colour literals live only in the token blocks
- **W1306** No non-test `src/renderer/**/*.tsx` shall hold JSX text with a Unicode letter, or a string-literal `placeholder`, `title`, `aria-label`, `alt` or `label` attribute with a letter, except the names Atril, Jira, Claude, Libretto, Worktree, In-place, `tmux ·` and the sample inputs `https://gitlab.com`, `.env`, `~/code/my-repo`, `pnpm run dev`.
  Proof: src/preload/i18n.test.ts no bare jsx text or label skips t
- **W1307** No tracked path shall have a segment named `secrets`; the string `secrets.bin` shall appear in non-test source only in `src/main/credentials/store.ts`; `readSecret` and imports of a `credentials/` module shall appear only under `src/main`.
  Proof: src/main/rules.test.ts secrets stay in main and no folder is called secrets
- **W1308** Except `src/main/rules.test.ts` (the scan itself), no file under `.githooks`, `.claude` or `.github`, no `package.json` script and no test file outside `evals/` shall name `evals/run.mjs`.
  Proof: src/main/rules.test.ts nothing automatic starts the evals
- **W1309** Outside `src/main/rules.test.ts`, `connectOverCDP` shall appear only in `scripts/cdp-drive.mjs`; every `screencapture` call in `scripts` and `src` shall pass `-l`; every direct tmux spawn (a call `('tmux', [`) in a test file or `src/main/test-helpers.ts` shall pass `'-L'` as its first argument, and every such spawn in non-test `src/main` shall spread `tmuxArgs()` first.
  Proof: src/main/rules.test.ts drives attach verified, film only the window and tests use their own tmux
- **W1310** `launch` in `scripts/cdp-record.mjs` shall refuse before seeding or spawning anything when `<root>/node_modules/electron/path.txt` is missing or names no file under `<root>/node_modules/electron/dist`, with an error that names `node node_modules/electron/install.js && pnpm -s run rebuild`; nothing is seeded or spawned.
  Proof: scripts/cdp-record.test.ts launch refuses a worktree whose Electron is not installed
- **W1311** `src/main/index.ts` shall have at most 1106 newlines; `src/preload/api.ts` at most 23 occurrences of `{ error: string }`; `.agents/changes` at most one folder; no two tracked paths under `src` or `scripts` shall differ only by letter case once the extension is dropped.
  Proof: src/main/rules.test.ts the ratchets hold
- **W1312** `CLAUDE.md` shall name `.agents/user-map.md` and `Check:` and stay at most 7000 bytes.
  Proof: src/main/harness.test.ts CLAUDE.md stays a short brief that points at the hooks

- **W1313** Under vitest, `claude` found first on `PATH` shall be a double that exits 97 saying «the real claude is refused in tests», unless a test puts its own fake first.
  Proof: src/main/rules.test.ts a test that forgets its fake claude meets a refusal

## Approach

### Summary
One new test file over the repo tree (`rules.test.ts`) holds the scans that belong to no module; the colour, i18n and hook checks join the tests that already own those rules; two small shell hooks; one refusal in `cdp-record.mjs`. The 282 lessons get their `Check:` line from a read of each one against the tests (six scoped readers, links verified by the guard itself).

### Technical context
Vitest 5 in node and jsdom, `globSync` from `node:fs`, `typescript` (already a dev dependency) to walk JSX, `git ls-files` for tracked paths. The pre-push hook gets the remote URL as `$2`. Git runs `commit-msg` with the message file as `$1`.

### The approach
- **Lessons guard:** split the file on `^## `; per block, collect `^Check: ` lines; parse items; `existsSync` + `statSync().isFile()` + `includes(name)`. The parser is a function in the test file, exercised on planted fixtures and on the real file.
- **Proof guard:** per `Proof:` line, split on `;`, take the first token ending in a source extension as the path and the rest (quotes trimmed) as the name.
- **User map:** read the ids from `Rail.tsx` (`id: '…'`), the views from the `v === '…'` comparisons after `snapshotView()` in `App.tsx`, the accelerators from `accelerator: '…'` in `menu.ts`; each must appear as `` `x` `` in the map.
- **JSX:** `ts.createSourceFile` per file, visit `JsxText` and `JsxAttribute` with a string initializer.
- **Colours:** walk `styles.css` top-level blocks by brace depth and keep the selector of each depth-0 block.
- **Hooks:** POSIX `sh` with `grep -E`, like `pre-push`.

### The alternatives it beat
| Considered | Why it lost |
|---|---|
| A custom ESLint plugin for every rule | the repo scans read Markdown, CSS and hooks, not only TS; `no-restricted-syntax` already covers what fits |
| stylelint for colours | a new dependency for one rule a 30-line scan holds |
| Tests in pre-commit | minutes per commit under git load |
| Copying W1209's `run.ts` refusal here | a sure conflict with `merged-cleanup` |
| Only a shape check of `Check:` lines | links rot silently when a test is renamed, the very lesson behind W1301 |

### Risks
| Risk | Mitigation |
|---|---|
| Libretto's review-work appends a lesson without `Check:` | the suite fails at the next gate and names the header: that is the point; noted for the Libretto change running in parallel |
| A loose link (lesson → nearest test) | links were read by scoped readers; weak ones named in Review findings |
| A ratchet blocks an honest change | it is a number in a test, raised on purpose in the same diff |

### Validation and rollback
Each new test seen red on a planted violation, then green. Terminal videos: the gates, and a planted lesson without `Check:` failing then passing. Rollback: one revert.

### Complexity deliberately kept
The verbatim-name check on links: without it a `Check:` line is prose again.

## Checklist

- [x] Lessons and proofs guard; every lesson linked; the dead citation fixed · Closes: W1300, W1301
- [x] User map and its test; CLAUDE.md pointer · Closes: W1302, W1312
- [x] Hooks: commit-msg and pre-push remote · Closes: W1303, W1304
- [x] Scans: colours, JSX text, secrets, evals, drives, ratchets · Closes: W1305, W1306, W1307, W1308, W1309, W1311
- [x] `launch` refuses a worktree without Electron · Closes: W1310, W1313
- [x] Videos and `## Demo`

## Review findings
- fixed: the scans would have caught their own test file — they skip `rules.test.ts`
- fixed: `index.ts`'s ceiling depended on how lines are counted — newlines, as `wc -l`
- fixed: colours inside `@media` were undefined — at-rules are descended into
- fixed: W1309 passed `execSync("screencapture …")` and a double-quoted `"tmux"` — any line naming screencapture needs `-l`, both quotes count
- fixed: W1308 missed an untracked hook — hooks and tests are read from disk
- fixed: two lesson links guarded a neighbour of the lesson — now `none` with the reason
- not ours: a link is a verbatim `includes`, so a test name kept only in a comment still passes — the contract says «appears verbatim»; parsing `it()` calls is a later step
- not ours: three lessons with several bullets link the check for one bullet — the rest are judgments with no check

## Lessons inventory

285 lessons after this change: 142 link a test, hook, lint rule or code path; 143 say `none — <why>`. What stays prose, by kind: a cold reviewer's judgment on a contract (spec gaps, wording, scope); one-off decisions and answered questions; things only the real app, a real forge or a real Claude Code show (layout, notifications, selector keys); operator habits outside the repo (stale checkouts, `sd` quirks, reading a gate's exit code); load flakes measured and left; deferred work (one `Problem` type, the notify wiring seam).

## Demo

Terminal of the gates (typecheck, lint, full suite):

![gates](gates.gif)

A lesson planted without `Check:` fails the suite, and passes once linked:

![planted](planted.gif)
