# evals-start-flow

Targets: evals
Durable decisions: the ones in Prior decisions below
Tracker: GitHub pausf/atril#3 (label `dogfood`). Type: **bug** — something already built behaves wrong.

## The ask, verbatim

> Fix GitHub issue pausf/atril#3 (gh issue view 3 -R pausf/atril): headless eval runs never start the Libretto flow. First investigate without spending quota (claude --help, plugin loading, setting sources, how slash commands behave under -p). Make the report refuse to score a run whose skills called is empty. Pau approved spending quota on evals for this fix, but keep it minimal: Sonnet or Haiku only, one task, at most 2 runs per attempt, at most 3 attempts in total; never Opus or Fable. Use criterion ids W500+. Run it through the Libretto flow, open a PR against main and do not merge it.

## The report, in the reporter's words (issue #3)

- Observed: "The first real eval run (`node evals/run.mjs --model haiku --tasks add-coupon --runs 2`, PR #17) scored 0 of 2 with `skills called: none`: Claude solved the task directly in 15–22 s."
- Expected: prefixing the prompt with `/libretto:libretto-attacca` under `claude -p` starts the flow.
- Asked: "Find how a headless run loads the plugin and invokes the command (plugin dir, setting sources, slash-command handling under -p), and make the report refuse to score a run whose `skills called` is empty."

## The reading

A bug in `evals/run.mjs`. Investigated without spending quota (29 nov 2026):

- `claude plugin list` shows no `libretto` plugin, and `claude plugin details libretto` answers `Plugin "libretto" not found`. Libretto is not installed on this machine at all.
- Atril loads it per session: `src/main/agent.ts` `agentArgv` always passes `--plugin-dir <resources>/libretto` (this very session runs as `claude --settings … --plugin-dir …/resources/libretto … /libretto:libretto-attacca …`).
- `evals/run.mjs` `runClaude` passes no `--plugin-dir`, so under `-p` the command `/libretto:libretto-attacca` names nothing; the prompt reached the model as plain text and it solved the task directly, which is exactly the 15–22 s, no-skill run in the issue.
- Setting sources are not the cause: the user source only adds the person's own plugins (engram, ponytail, vercel), none of which is Libretto. `--help` says skills and plugin commands resolve under `-p` (`--bare`: "Skills still resolve via /skill-name").

So the fix is one flag, and the second half of the issue makes the report unable to hide the same failure again.

## Decision log

### Session 2026-11-29
- Q: Which plugin does the eval load? → A: the one in this repo, `resources/libretto`, by absolute path, always (assumed). It is what Atril ships and what a skills change edits; an installed copy would measure something else. If wrong: one line in `runClaude`, or `-- --plugin-dir <other>` adds another.
- Q: What does "refuse to score" mean for a run with no skill called? → A: the run stays in the report and the JSON, marked `scored: false` and `NOT SCORED`, every check failing with the reason "no skill was called: the Libretto flow never started, so this run is not scored"; it is left out of every `passed of N` and counted apart as `not scored` (assumed). A 0 in "x of N" would read as the harness failing the task, which is the misreading the issue is about. If wrong: count it as a failure instead, one condition in `summarize`.
- Q: Does a run whose claude could not be started become "not scored" too (its skills are also empty)? → A: no, it stays a scored failure as E4/E14 say (assumed): nothing started, so there is no flow to have skipped, and E14 is a landed promise. If wrong: drop the `spawnError` exception.
- Q: Does a run that timed out or exited non-zero with no Skill call get scored (E4, E11, E14 say "scored from disk")? → A: no, not scored (assumed): the rule is about whether the flow started, and a dead run that never entered it says nothing about it either. E4, E11 and E14 are amended to say "a run that called a skill"; their fakes now call a Skill first. If wrong: add `timedOut || exitCode` to the exception beside `spawnError`.
- Q: What counts as "a Skill call"? → A: a `tool_use` named `Skill` whose `input.skill` is a string, exactly what the transcript reader records in `skills` (assumed). A malformed Skill call is no evidence of the flow. If wrong: the reader also records non-string inputs.
- Q: How do the real proof attempts run? → A: one attempt is one `node evals/run.mjs --model haiku --tasks add-coupon --runs 2 --yes` at the default `--max-budget-usd 3`; haiku first; sonnet only for an attempt after a haiku attempt that did call a skill but stalled before writing code; at most 3 attempts (assumed). Box 3 closes when the result is recorded, whatever it is; if every attempt still shows no skill, the spec's "Open finding" says so and issue #3 stays open. If wrong: change the model or the count, nothing in the code.
- Q: After the cold review (review-spec), go on? → A: the invocation carried the document into phase 6 (attacca). Findings acted on: W501 split (refusal / totals) with one-test-holds-every-clause; W503 proves the console line through `main` with a new fake mode `direct`; "Skill call" defined; timed-out and non-zero no-skill runs decided; `<runs>` and the all-unscored case defined; E4, E6, E9, E11, E14 marked `(amended)`; box 3 given its attempt rules and its closing condition. Noted, no change: W500's folder clause is asserted by its test; the fake already records argv.
- Q: Interview? → A: zero questions; the issue and the code settle the shape, the rest is assumed above (attacca, and the repo's autonomy rule).
- Q: Real proof budget? → A: as given by Pau in the ask: Sonnet or Haiku only, one task, at most 2 runs per attempt, at most 3 attempts in total; never Opus or Fable.

## Outcomes

- `node evals/run.mjs` spawns claude with `--plugin-dir <repo>/resources/libretto`, so `/libretto:libretto-attacca` resolves in a headless run the same way it does in an Atril session.
- A run whose transcript shows no Skill call is refused a score: the report marks it `NOT SCORED`, leaves it out of every `passed of N`, and says how many runs were not scored; the console's last summary line says the same.
- Proven by hand with real quota within Pau's budget (see the decision log for what an attempt is): the result, whatever it is, replaces the "Open finding" paragraph in the evals spec's `## Prior decisions`.

## Scope boundaries

In: `evals/run.mjs` (the flag, the console line), `evals/score.mjs` (refusal, totals, report), their tests, the evals spec.

Out, named:
- No `--plugin-dir` option on the runner: extra arguments after `--` already reach claude.
- No change to setting sources or to user hooks (the known side effect stays documented).
- No judgement of *which* skills were called: one Skill call is enough to be scored. A run that starts the flow and abandons it is scored, and fails its checks.
- No change to the three tasks, the five checks or the sample repo.
- No full-set run: the proof stays within the budget above.

Never scoped out: an unscored run is still written to the report with its reason, never dropped silently.

## Constraints

- Same as the evals spec: plain `.mjs`, no dependency, tests under vitest with the fake claude, never the real one.
- Criterion ids W500+.

## Prior decisions

- E4 and E14 stand: an unstartable claude is a scored failure on all five checks.
- All four `(assumed)` answers in the decision log above, each with what changes if it is wrong.
- Root cause (29 nov 2026, no quota spent): Libretto is not an installed plugin; Atril loads `resources/libretto` with `--plugin-dir` per session and the runner did not, so `/libretto:libretto-attacca` named nothing under `-p`.
- Proof run (29 nov 2026, attempt 1 of the 3 Pau allowed): `node evals/run.mjs --model haiku --tasks add-coupon --runs 2 --yes --keep`, claude 2.1.332. Both runs called skills, so the premise holds: run 1 `libretto:libretto-attacca, libretto:review-work, evidence, simplify` ($0.12); run 2 the whole flow, `libretto:libretto-flow, find-work, write-spec, write-plan, write-tasks, review-spec, build-and-check, review-work, present-work, record-work` ($0.50). Score: 0 of 2 scored runs passed, 0 not scored; `acceptance`, `files` and `gates` 2 of 2; run 1 failed `tests-first` (src/coupon.js written before any test), run 2 failed `spec` (criterion S2 without its Proof on the next line). Not investigated here: whether those two are the flow's failures or the checks' (the `spec` check's ceiling is named above); that is the evals' first real comparison point, not this bug. This replaces the 26 nov "Open finding".

## Task breakdown

- The runner passes the bundled plugin dir.
- The scorer refuses a run with no skill called; totals leave it out and count it.
- The report and the console line show the refusal.
- One real proof run within the budget.

## Verification criteria

- **W500** The runner shall spawn claude with `--plugin-dir` followed by the absolute path of the repo's `resources/libretto` (a folder holding `.claude-plugin/plugin.json`), before the prompt.
  Proof: evals/run.test.ts "loads the bundled Libretto plugin so the command resolves headless"
- **W501** If a run's claude started and its transcript holds no Skill call (a `Skill` tool_use whose `input.skill` is a string), whether it ended, timed out or exited non-zero, then the scorer shall mark it `scored: false` and `passed: false` with every check failing on the reason "no skill was called: the Libretto flow never started, so this run is not scored"; a run with a spawn error shall stay `scored: true`, and every other run shall carry `scored: true`. One test holds every clause.
  Proof: evals/score.test.ts "a run with no skill called is refused a score"
- **W502** The totals shall leave a `scored: false` run out of every `passed of N` (per task, per check and in total, so N counts scored runs only and reads `0 of 0` when none was scored) and count it as `unscored` per task and in total; the Markdown shall show it as `NOT SCORED` in the runs table, leave it out of `Failures`, and, when any run was not scored, carry `- Not scored: <k> of <all runs in the report> (no skill called)` right under the `Passed` line; the JSON's `summary.total` shall carry `unscored`. One test holds every clause.
  Proof: evals/score.test.ts "the report names the runs it refused to score"
- **W503** When a run is not scored, the runner shall print `NOT SCORED (no skill called)` for it on stderr, and its final console summary shall read `<x> of <N> scored runs passed, <k> not scored (no skill called)` (the clause after the comma only when k > 0).
  Proof: evals/run.test.ts "the console says how many runs were not scored"
- **E4** (amended) A run shall pass only when all five checks pass, and the totals shall give, per task, `passed of N` over scored runs and, per check, how many scored runs passed it; a run whose claude could not be started shall fail all five checks with the spawn error as the reason, while every other run that called a skill, including one that timed out, was stopped by the budget or exited non-zero, shall be scored on all five checks from what is on disk.
  Proof: evals/score.test.ts "a run passes only when every check passes and totals read x of N"
- **E6** (amended) The report writer shall create its output directory (`--out`, default `evals/reports/`) when missing and write there `<UTC timestamp>-<model>.json` and `.md`; the JSON holds the model, the claude version (read once with `claude --version`, after the confirmation and never on a refusal), the command prefix, the start time and every run's checks, reasons, `scored`, cost, duration, skills called and `timedOut`, with `summary.total` holding `passed`, `of` and `unscored`, and the Markdown has a table of `passed of N` per task and per check and the reason of every failed check of a scored run.
  Proof: evals/score.test.ts "writes JSON and Markdown that show x of N per task"
- **E9** (amended) The runner shall run each attempt in a fresh temp directory under the OS temp dir, copied from `evals/sample/`, with `git init` and one baseline commit, and shall spawn `claude` there with `-p`, `--output-format stream-json`, `--verbose`, `--model`, `--permission-mode bypassPermissions`, `--no-session-persistence`, `--max-budget-usd` (default 3, so the test asserts its value too), `--plugin-dir <repo>/resources/libretto` and the prompt `<command> <task prompt>` followed by the arguments given after `--`; it shall remove the directory afterwards unless `--keep` is given.
  Proof: evals/run.test.ts "runs each attempt in a fresh git repo with the headless flags"
- **E11** (amended) If a run exceeds the timeout (default 20 minutes), then the runner shall kill claude's whole process group so its descendants stop writing, mark the run `timedOut`, and score it from what is on disk when it called a skill (W501 otherwise); the test's fake claude calls a skill, starts a child process and the test asserts the child is gone.
  Proof: evals/run.test.ts "kills a run past the timeout and scores what is on disk"
- **E14** (amended) If the `claude` binary cannot be started, then the runner shall record that run as failed in every check with the spawn error as the reason and carry on with the next run; if claude exits non-zero after calling a skill, then it shall record the exit code with the run and score it from what is on disk.
  Proof: evals/run.test.ts "a missing or failing claude is a scored failure, not a thrown stack"

## Approach

### Summary

One flag in `runClaude` loads the bundled plugin; one condition in `scoreRun` refuses a run that called no skill; `summarize`, the Markdown and a new `totalLine` read that refusal.

### Technical context

Node 24 `.mjs`, vitest tests with `evals/fake-claude.mjs` as claude. Gates: `pnpm -s typecheck`, `pnpm -s lint`, `pnpm -s test`. Blast radius: `evals/run.mjs`, `evals/score.mjs`, `evals/score.test.ts`, `evals/run.test.ts`; the evals spec at landing.

### The approach

- `run.mjs`: `const PLUGIN = join(HERE, '..', 'resources', 'libretto')`; `runClaude` args gain `'--plugin-dir', PLUGIN` before the prompt.
- `score.mjs` `scoreRun(task, evidence)`: evidence gains `skills: string[]`; after the spawn-error branch, `if (!evidence.skills?.length)` returns `{ passed: false, scored: false, checks }` with every check `fail(NOT_SCORED)`. Otherwise `scored: true`. `runOnce` passes `transcript.skills`.
- `summarize`: a run with `scored === false` adds to `unscored` (task and total) and nothing else; `of` and per-check counts only count scored runs. The `checks` denominator in the Markdown becomes `total.of` (scored runs).
- Markdown: runs table result `NOT SCORED`; under `Passed`, `- Not scored: k of <runs> (no skill called)` when k > 0. The `Failures` list skips unscored runs: their one reason is the `Not scored` line.
- `totalLine(summary)` in `score.mjs` returns the console sentence; `main` prints it, and the per-run stderr line reads `NOT SCORED (no skill called)`.
- `evals/fake-claude.mjs`: every mode calls a Skill first except a new `direct` mode, which solves the task with no Skill call (the issue's failure, reproduced without quota).
- `skills` missing (`undefined`) counts as empty: the refusal never trusts an absent field.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Filter in `run.mjs` main | Drops the run from the report; the scope says an unscored run is never dropped silently. |
| Count a no-skill run as a failure | "0 of 2" reads as the flow failing the task, the misreading issue #3 is about. |
| Install Libretto as a user plugin | Changes Pau's machine, and measures an installed copy rather than what Atril ships. |
| `--setting-sources` changes | Not the cause: no setting source holds Libretto. |

### Risks

| Risk | What catches it |
|---|---|
| `--plugin-dir` loads but `-p` still does not expand the command | The real proof run; and W501 now refuses to score it instead of reporting 0 of N. |
| Existing score tests build evidence with no `skills` and become unscored | The shared fixture gains `skills`, which is the realistic evidence; the E4 test still checks spawn errors stay scored. |
| A real flow calls skills only inside a sub-agent, absent from the stream | Attacca calls `find-work` from the main session first; if a real run shows otherwise, the refusal reports it, never a false 0. |

### Validation and rollback

W500 is red now (no `--plugin-dir` in argv); W501/W502 red now (no `scored`, no `unscored`). Each is seen red before the code. Rollback: one revert.

### Complexity deliberately kept

None.

## Checklist

- [x] the runner loads the bundled plugin, test seen red first · Closes: W500, E9
- [x] the scorer refuses a no-skill run, the totals leave it out, the report and console line name it, tests seen red first · Closes: W501, W502, W503, E4, E6, E11, E14
- [x] one real proof run within Pau's budget, its `skills called` recorded · waits on boxes 1 and 2 · Closes: the third outcome (closed when the result replaces the spec's Open finding)
