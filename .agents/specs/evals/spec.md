# Evals

Governs: evals/**

A small, fixed set of tasks that Claude Code runs through the Libretto flow in a throwaway sample repo, each run scored by deterministic checks, so a change in the skills, in `CLAUDE.md` or in the model reads as "x of N before, y of N after".

## Outcomes

### Agent harness evals (add-agent-harness-evals, 26 nov 2026)

- `node evals/run.mjs --model <m> [--tasks a,b] [--runs N] [--yes]` prints how many Claude runs it is about to make (tasks × N, on which model), asks `y/N` unless `--yes`, then runs each attempt headless in its own fresh git repo copied from `evals/sample/` and scored by five deterministic checks: `acceptance`, `files`, `spec`, `tests-first`, `gates`.
- It writes `evals/reports/<timestamp>-<model>.json` and `.md`: per task `x of N` runs passed, per check pass counts, the reason of each failed check, cost and duration per run.
- Three tasks ship: `add-coupon` (feature), `fix-rounding` (a bug), `add-stock-check` (feature with an error path).
- Nothing starts it by itself: not `pnpm test`, not the pre-commit hook, not CI.
- Proven once, by hand: 1 task × 2 runs on the cheapest model (`haiku`), and no more. Done on 26 nov 2026 with a negative result (no skill called: the runner did not load the plugin), and again on 29 nov 2026 after the fix: both runs called skills, so the flow starts headless (see Prior decisions).

### Headless runs start the flow (evals-start-flow, 29 nov 2026)

- `node evals/run.mjs` spawns claude with `--plugin-dir <repo>/resources/libretto`, so `/libretto:libretto-attacca` resolves in a headless run the same way it does in an Atril session.
- A run whose transcript shows no Skill call is refused a score: the report marks it `NOT SCORED`, leaves it out of every `passed of N`, and says how many runs were not scored; the console's last summary line says the same.
- Proven by hand with real quota within Pau's budget (see the decision log for what an attempt is): the result, whatever it is, replaces the "Open finding" paragraph in the evals spec's `## Prior decisions`.

## Scope boundaries

### Agent harness evals (add-agent-harness-evals, 26 nov 2026)

In: `evals/run.mjs` (I/O: copy, git, spawn claude, run `node --test`), `evals/score.mjs` (pure: checks, aggregate, transcript reader, report), `evals/sample/`, `evals/tasks/<id>/` (three), their tests, `.agents/specs/evals/spec.md`, one `evals/reports/` line in `.gitignore`, `evals/sample/**` and `evals/tasks/**` excluded from vitest's default include in `vitest.config.ts`, one line in `CLAUDE.md` saying the evals spend quota and are run only by hand.

Out, named so it is not added quietly:
- No `--compare` command, no history of reports, no dashboard (two reports side by side do it).
- No LLM-as-judge: every check is deterministic.
- No use of the Atril app, no entry in `bocetos/novedades.html` (dev tooling, nothing the person sees).
- No scheduled or CI run, no `package.json` script.
- No `--bare` mode or API-key path.
- No more than the one proof run of 1 task × 2 runs; the full set is for Pau to run when he chooses.
- A fourth task or another language for the sample.

Never scoped out: the run happens in a temp dir and never inside a real repo; nothing from the person's Claude config is copied into a report; a failure to run (claude missing, crashed, timed out) is a scored failure with its reason, never a thrown stack.

### Headless runs start the flow (evals-start-flow, 29 nov 2026)

In: `evals/run.mjs` (the flag, the console line), `evals/score.mjs` (refusal, totals, report), their tests, the evals spec.

Out, named:
- No `--plugin-dir` option on the runner: extra arguments after `--` already reach claude.
- No change to setting sources or to user hooks (the known side effect stays documented).
- No judgement of *which* skills were called: one Skill call is enough to be scored. A run that starts the flow and abandons it is scored, and fails its checks.
- No change to the three tasks, the five checks or the sample repo.
- No full-set run: the proof stays within the budget above.

Never scoped out: an unscored run is still written to the report with its reason, never dropped silently.

## Constraints

### Agent harness evals (add-agent-harness-evals, 26 nov 2026)

- Plain Node 24 `.mjs`, no new dependency, no build; `import process from 'node:process'` as `scripts/bundle-libretto.mjs` does; it must pass the repo's `pnpm lint`. Tests are `*.test.ts` under vitest, as `scripts/libretto-models.test.ts`.
- The sample repo has no dependencies: ESM, tests with `node:test`, `npm test` is `node --test`.
- Every text (code, comments, fixtures, task prompts, report) in English.
- The tests never call the real `claude`: a fake executable passed with `--claude` stands in. They use temp dirs only.
- Headless flags: `-p`, `--output-format stream-json --verbose`, `--model`, `--no-session-persistence` (so eval sessions never land in `~/.claude/projects`, which Atril's skills-usage reads), `--max-budget-usd` (default 3), a run timeout (default 20 minutes). Extra arguments after `--` go to claude as they are.
- Known side effect: the person's user-level hooks and memory tools run as in any session; `-- --setting-sources project,local` turns them off.
- `evals/reports/` is git-ignored.

### Headless runs start the flow (evals-start-flow, 29 nov 2026)

- Same as the evals spec: plain `.mjs`, no dependency, tests under vitest with the fake claude, never the real one.
- Criterion ids W500+.

## Prior decisions

### Agent harness evals (add-agent-harness-evals, 26 nov 2026)

Taken on 26 nov 2026, all marked `(assumed)` in the decision log above: real setup instead of `--bare`; bypassed permissions in a temp dir; `--model` required; `/libretto:libretto-attacca` as the prompt; tests-first read from the transcript; hidden acceptance tests; no `--compare`; no interview.

`ponytail:` ceilings: a run is judged by the first write order only (a sub-agent whose writes are absent from the stream makes `tests-first` fail with a reason, and the fallback is git order); the `spec` check treats any bullet containing `shall` as a criterion, so a Constraint written with `shall` fails the run and the reason quotes the line; runs go one after another, parallel runs when the full set takes too long and the quota allows.

Resolved finding (26 nov, fixed 29 nov 2026, issue #3): the first proof run scored 0 of 2 with `skills called: none` because the runner never loaded Libretto (`--plugin-dir`); see "Headless runs start the flow" below for the cause, the fix and the re-run. Any report's `skills called` still comes before its scores, and a run with none is now refused a score (W501).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| One `run.mjs` with everything inside | Scoring could only be tested by spawning processes; the ask wants the scoring tested first. |
| TypeScript with a loader or build | `tsconfig` does not cover `evals/`, and a loader is a new dependency for a script run by hand. |
| The Claude Agent SDK instead of spawning the CLI | A new dependency, and it would not exercise the CLI path the person actually uses. |
| Git history for `tests-first` | Libretto commits tests and code together, so commit order proves nothing; the write order does. |
| Parallel runs | Faster, but 3 concurrent full flows burn quota in a burst; sequential until the full set is too slow. |
| `--bare` plus explicit plugin flags | Auth is API-key only; the person uses OAuth, and the real setup is what is being compared. |

#### Decision log, answers as given (2026-11-26)
- Q: Run Claude with the person's real setup (plugins, hooks, global CLAUDE.md) or with `--bare` and explicit plugin/prompt flags? → A: real setup (assumed). `--bare` reads auth only from `ANTHROPIC_API_KEY`, never OAuth or keychain, and Pau signs in with OAuth; and the real setup is what a skills/CLAUDE.md/model change touches. If wrong: runs need an API key and `--plugin-dir`, one flag set in `run.mjs`.
- Q: Permissions for the headless run? → A: `--permission-mode bypassPermissions` inside a throwaway temp dir (assumed). The Libretto flow runs many different commands and an allowlist would score permission denials instead of the harness. If wrong: swap the flag for `acceptEdits` plus `--allowedTools` in one place.
- Q: Which model, and how many runs by default? → A: `--model` is required, no default, so a run can never silently use an expensive model; `--runs` defaults to 3 (assumed). If wrong: give `--model` a default.
- Q: How does the task start the flow? → A: the prompt is `/libretto:libretto-attacca <task prompt>` (assumed), because attacca never waits for a person, which a headless run cannot answer; `--command` overrides the prefix. If wrong: the first proof run shows the skill was not invoked, and only the prefix changes.
- Q: Where does "tests written before code" come from? → A: the order of Write/Edit/MultiEdit calls in the stream-json transcript, not git history (assumed): Libretto commits tests and code together, so commit order proves nothing. If wrong (sub-agent writes are not in the stream): the check reports "no write seen" and a git-order fallback is added.
- Q: Hidden acceptance tests? → A: yes, one `acceptance.test.js` per task, copied into the repo only after the run (assumed). The agent's own tests can be vacuous, so "the task was done" needs a test the agent never saw.
- Q: Compare two reports with a command? → A: no (assumed). Two Markdown reports side by side already read as "x of N before, y of N after"; add `--compare` when it is done by hand often.
- Q: Approach: a pure `score.mjs` plus an I/O `run.mjs` in plain `.mjs`, one file for everything, or TypeScript run through a loader? → A: pure `score.mjs` + I/O `run.mjs`, plain `.mjs` (assumed). One file loses the "scoring logic first, tested without spawning anything" the ask wants; TypeScript needs a loader or a build and `tsconfig` does not cover `evals/`. If wrong: rename to `.ts` and add `evals/` to a tsconfig.
- Q: After the cold review (review-spec) found gaps, how to go on? → A: "Corregir el documento primero (Recomendada)". Applied: killed and timed-out runs are scored from disk, only an unstartable claude fails all five (E4, E11, E14); `--permission-mode` and the defaults are asserted (E9); Proof format fixed (E1); a non-`y` answer aborts (E7); non-terminal refusal and numeric flags moved to E8; limits on `npm test` and acceptance (E10); process-group kill (E11); path normalisation, skills and `result` fields (E5); report location and version source (E6); E12 split from E15.
- Q: Interview? → A: zero questions; the request settled the shape and the rest is assumed above (autonomy rule of this repo).

### Headless runs start the flow (evals-start-flow, 29 nov 2026)

- E4 and E14 stand: an unstartable claude is a scored failure on all five checks.
- All four `(assumed)` answers in the decision log above, each with what changes if it is wrong.
- Root cause (29 nov 2026, no quota spent): Libretto is not an installed plugin; Atril loads `resources/libretto` with `--plugin-dir` per session and the runner did not, so `/libretto:libretto-attacca` named nothing under `-p`.
- Proof run (29 nov 2026, attempt 1 of the 3 Pau allowed): `node evals/run.mjs --model haiku --tasks add-coupon --runs 2 --yes --keep`, claude 2.1.332. Both runs called skills, so the premise holds: run 1 `libretto:libretto-attacca, libretto:review-work, evidence, simplify` ($0.12); run 2 the whole flow, `libretto:libretto-flow, find-work, write-spec, write-plan, write-tasks, review-spec, build-and-check, review-work, present-work, record-work` ($0.50). Score: 0 of 2 scored runs passed, 0 not scored; `acceptance`, `files` and `gates` 2 of 2; run 1 failed `tests-first` (src/coupon.js written before any test), run 2 failed `spec` (criterion S2 without its Proof on the next line). Not investigated here: whether those two are the flow's failures or the checks' (the `spec` check's ceiling is named above); that is the evals' first real comparison point, not this bug. This replaces the 26 nov "Open finding".

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Filter in `run.mjs` main | Drops the run from the report; the scope says an unscored run is never dropped silently. |
| Count a no-skill run as a failure | "0 of 2" reads as the flow failing the task, the misreading issue #3 is about. |
| Install Libretto as a user plugin | Changes Pau's machine, and measures an installed copy rather than what Atril ships. |
| `--setting-sources` changes | Not the cause: no setting source holds Libretto. |

#### Decision log, answers as given (2026-11-29)
- Q: Which plugin does the eval load? → A: the one in this repo, `resources/libretto`, by absolute path, always (assumed). It is what Atril ships and what a skills change edits; an installed copy would measure something else. If wrong: one line in `runClaude`, or `-- --plugin-dir <other>` adds another.
- Q: What does "refuse to score" mean for a run with no skill called? → A: the run stays in the report and the JSON, marked `scored: false` and `NOT SCORED`, every check failing with the reason "no skill was called: the Libretto flow never started, so this run is not scored"; it is left out of every `passed of N` and counted apart as `not scored` (assumed). A 0 in "x of N" would read as the harness failing the task, which is the misreading the issue is about. If wrong: count it as a failure instead, one condition in `summarize`.
- Q: Does a run whose claude could not be started become "not scored" too (its skills are also empty)? → A: no, it stays a scored failure as E4/E14 say (assumed): nothing started, so there is no flow to have skipped, and E14 is a landed promise. If wrong: drop the `spawnError` exception.
- Q: Does a run that timed out or exited non-zero with no Skill call get scored (E4, E11, E14 say "scored from disk")? → A: no, not scored (assumed): the rule is about whether the flow started, and a dead run that never entered it says nothing about it either. E4, E11 and E14 are amended to say "a run that called a skill"; their fakes now call a Skill first. If wrong: add `timedOut || exitCode` to the exception beside `spawnError`.
- Q: What counts as "a Skill call"? → A: a `tool_use` named `Skill` whose `input.skill` is a string, exactly what the transcript reader records in `skills` (assumed). A malformed Skill call is no evidence of the flow. If wrong: the reader also records non-string inputs.
- Q: How do the real proof attempts run? → A: one attempt is one `node evals/run.mjs --model haiku --tasks add-coupon --runs 2 --yes` at the default `--max-budget-usd 3`; haiku first; sonnet only for an attempt after a haiku attempt that did call a skill but stalled before writing code; at most 3 attempts (assumed). Box 3 closes when the result is recorded, whatever it is; if every attempt still shows no skill, the spec's "Open finding" says so and issue #3 stays open. If wrong: change the model or the count, nothing in the code.
- Q: After the cold review (review-spec), go on? → A: the invocation carried the document into phase 6 (attacca). Findings acted on: W501 split (refusal / totals) with one-test-holds-every-clause; W503 proves the console line through `main` with a new fake mode `direct`; "Skill call" defined; timed-out and non-zero no-skill runs decided; `<runs>` and the all-unscored case defined; E4, E6, E9, E11, E14 marked `(amended)`; box 3 given its attempt rules and its closing condition. Noted, no change: W500's folder clause is asserted by its test; the fake already records argv.
- Q: Interview? → A: zero questions; the issue and the code settle the shape, the rest is assumed above (attacca, and the repo's autonomy rule).
- Q: Real proof budget? → A: as given by Pau in the ask: Sonnet or Haiku only, one task, at most 2 runs per attempt, at most 3 attempts in total; never Opus or Fable.

## Task breakdown

## Verification criteria

### Agent harness evals (add-agent-harness-evals, 26 nov 2026)

- **E1** The `spec` check shall pass when the added text under `.agents/` holds at least one criterion line (a bullet containing `shall`) and every criterion line is followed, on its next non-empty line, by a `Proof:` line of the form `Proof: <path> "<test name>"` (a path, then the test name in double quotes); otherwise it shall fail and name what is missing (no criterion, or the criterion line without its Proof).
  Proof: evals/score.test.ts "the spec check wants shall criteria each followed by a Proof"
- **E2** The `tests-first` check shall pass when the first write to a test path (`test/`, `tests/`, `__tests__/` or `*.test.*`) comes before the first write to a source path (any other path outside `.agents/` and not `*.md` or `package.json`); it shall fail, with the reason, when no test is written, when no source is written, or when source comes first.
  Proof: evals/score.test.ts "tests come before source in the write order"
- **E3** The `files` check shall fail naming every expected file that does not exist; the `acceptance` check shall pass only when the hidden acceptance run exited 0 and fail naming its exit code otherwise; the `gates` check shall pass only when `npm test` on the final tree exited 0. One test holds one failing case per check.
  Proof: evals/score.test.ts "scores files, acceptance and gates from the evidence"
- **E4** A run shall pass only when all five checks pass, and the totals shall give, per task, `passed of N` over scored runs and, per check, how many scored runs passed it; a run whose claude could not be started shall fail all five checks with the spawn error as the reason, while every other run that called a skill, including one that timed out, was stopped by the budget or exited non-zero, shall be scored on all five checks from what is on disk.
  Proof: evals/score.test.ts "a run passes only when every check passes and totals read x of N"
- **E5** The transcript reader shall return the ordered paths of every Write, Edit and MultiEdit tool call, resolved against the run directory with both sides passed through `realpath` and made relative to it (a path outside the run directory is dropped), the names of the Skill tool calls in order, and `total_cost_usd`, `num_turns` and `duration_ms` of the `result` event (each `null` when there is no `result` event), and shall skip lines that are not JSON.
  Proof: evals/score.test.ts "reads the write order and the cost from a stream"
- **E6** The report writer shall create its output directory (`--out`, default `evals/reports/`) when missing and write there `<UTC timestamp>-<model>.json` and `.md`; the JSON holds the model, the claude version (read once with `claude --version`, after the confirmation and never on a refusal), the command prefix, the start time and every run's checks, reasons, `scored`, cost, duration, skills called and `timedOut`, with `summary.total` holding `passed`, `of` and `unscored`, and the Markdown has a table of `passed of N` per task and per check and the reason of every failed check of a scored run.
  Proof: evals/score.test.ts "writes JSON and Markdown that show x of N per task"
- **E7** When the runner is asked to start, it shall print the number of runs (tasks × N), the model, that each run is a full Libretto flow that spends quota and that permissions are bypassed inside a temp dir, and shall start none until the answer is `y` or `yes` in any case; any other answer shall end it with exit 1, the line `aborted` and no claude call; with `--yes` it shall not ask.
  Proof: evals/run.test.ts "prints the run estimate and waits for a yes"
- **E8** If `--model` is missing, a `--tasks` id is unknown, `--runs` is not a positive integer, `--timeout` or `--max-budget-usd` is not a positive number, or stdin is not a terminal and `--yes` is absent, then the runner shall exit non-zero with a one-line message naming the problem and make no claude call; `--command`, `--claude`, `--keep` and `--out` are not validated and `--` passes what follows to claude.
  Proof: evals/run.test.ts "refuses to start without a model, with an unknown task, with bad numbers or without a terminal"
- **E9** The runner shall run each attempt in a fresh temp directory under the OS temp dir, copied from `evals/sample/`, with `git init` and one baseline commit, and shall spawn `claude` there with `-p`, `--output-format stream-json`, `--verbose`, `--model`, `--permission-mode bypassPermissions`, `--no-session-persistence`, `--max-budget-usd` (default 3, so the test asserts its value too), `--plugin-dir <repo>/resources/libretto` and the prompt `<command> <task prompt>` followed by the arguments given after `--`; it shall remove the directory afterwards unless `--keep` is given.
  Proof: evals/run.test.ts "runs each attempt in a fresh git repo with the headless flags"
- **E10** After a run the runner shall collect, without trusting the agent's account: the expected files that exist, the exit code of `npm test` on the final tree, the exit code of the task's hidden acceptance test copied in after that as `acceptance.test.js` at the repo root (each of the two limited to 2 minutes, an exceeded limit counting as a non-zero exit), and the added lines under `.agents/` from the baseline to the final working tree (commits, uncommitted and untracked files), so a proposal the agent landed and deleted still counts.
  Proof: evals/run.test.ts "collects the evidence from the final tree even when the proposal was landed"
- **E11** If a run exceeds the timeout (default 20 minutes), then the runner shall kill claude's whole process group so its descendants stop writing, mark the run `timedOut`, and score it from what is on disk when it called a skill (W501 otherwise); the test's fake claude calls a skill, starts a child process and the test asserts the child is gone.
  Proof: evals/run.test.ts "kills a run past the timeout and scores what is on disk"
- **E12** The repo shall have no `package.json` script, git hook or workflow (the scan skips `evals/`) that mentions `evals/run.mjs`.
  Proof: evals/run.test.ts "nothing in the repo starts the evals by itself"
- **E13** The sample repo shall pass its own `npm test` at baseline, at least three tasks shall exist, and for each task copying its acceptance test into the baseline repo shall make `node --test` exit non-zero.
  Proof: evals/fixtures.test.ts "the sample is green and every task starts red"
- **E14** If the `claude` binary cannot be started, then the runner shall record that run as failed in every check with the spawn error as the reason and carry on with the next run; if claude exits non-zero after calling a skill, then it shall record the exit code with the run and score it from what is on disk.
  Proof: evals/run.test.ts "a missing or failing claude is a scored failure, not a thrown stack"
- **E15** When `evals/run.mjs` is imported, it shall start nothing: `main()` runs only when the file is executed directly.
  Proof: evals/run.test.ts "importing the runner starts nothing"

### Headless runs start the flow (evals-start-flow, 29 nov 2026)

- **W500** The runner shall spawn claude with `--plugin-dir` followed by the absolute path of the repo's `resources/libretto` (a folder holding `.claude-plugin/plugin.json`), before the prompt.
  Proof: evals/run.test.ts "loads the bundled Libretto plugin so the command resolves headless"
- **W501** If a run's claude started and its transcript holds no Skill call (a `Skill` tool_use whose `input.skill` is a string), whether it ended, timed out or exited non-zero, then the scorer shall mark it `scored: false` and `passed: false` with every check failing on the reason "no skill was called: the Libretto flow never started, so this run is not scored"; a run with a spawn error shall stay `scored: true`, and every other run shall carry `scored: true`. One test holds every clause.
  Proof: evals/score.test.ts "a run with no skill called is refused a score"
- **W502** The totals shall leave a `scored: false` run out of every `passed of N` (per task, per check and in total, so N counts scored runs only and reads `0 of 0` when none was scored) and count it as `unscored` per task and in total; the Markdown shall show it as `NOT SCORED` in the runs table, leave it out of `Failures`, and, when any run was not scored, carry `- Not scored: <k> of <all runs in the report> (no skill called)` right under the `Passed` line; the JSON's `summary.total` shall carry `unscored`. One test holds every clause.
  Proof: evals/score.test.ts "the report names the runs it refused to score"
- **W503** When a run is not scored, the runner shall print `NOT SCORED (no skill called)` for it on stderr, and its final console summary shall read `<x> of <N> scored runs passed, <k> not scored (no skill called)` (the clause after the comma only when k > 0).
  Proof: evals/run.test.ts "the console says how many runs were not scored"
