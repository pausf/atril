# evals-start-flow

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
- Q: Interview? → A: zero questions; the issue and the code settle the shape, the rest is assumed above (attacca, and the repo's autonomy rule).
- Q: Real proof budget? → A: as given by Pau in the ask: Sonnet or Haiku only, one task, at most 2 runs per attempt, at most 3 attempts in total; never Opus or Fable.

## Outcomes

- `node evals/run.mjs` spawns claude with `--plugin-dir <repo>/resources/libretto`, so `/libretto:libretto-attacca` resolves in a headless run the same way it does in an Atril session.
- A run whose transcript shows no Skill call is refused a score: the report marks it `NOT SCORED`, leaves it out of every `passed of N`, and says how many runs were not scored; the console's last summary line says the same.
- Proven by hand with real quota within Pau's budget (`add-coupon`, haiku or sonnet, ≤ 2 runs per attempt, ≤ 3 attempts): the report shows a non-empty `skills called` for the runs. The result, whatever it is, is recorded in `## Prior decisions` of the evals spec.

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
- Root cause recorded in `## The reading`, found with no quota spent.

## Task breakdown

- The runner passes the bundled plugin dir.
- The scorer refuses a run with no skill called; totals leave it out and count it.
- The report and the console line show the refusal.
- One real proof run within the budget.

## Verification criteria

- **W500** The runner shall spawn claude with `--plugin-dir` followed by the absolute path of the repo's `resources/libretto` (a folder holding `.claude-plugin/plugin.json`), before the prompt.
  Proof: evals/run.test.ts "loads the bundled Libretto plugin so the command resolves headless"
- **W501** If a run's claude started and its transcript holds no Skill call, then the scorer shall mark the run `scored: false` and `passed: false` with every check failing on the reason "no skill was called: the Libretto flow never started, so this run is not scored", and the totals shall leave it out of every `passed of N` (per task, per check and in total) and count it as `unscored` per task and in total; a run with a spawn error shall stay scored.
  Proof: evals/score.test.ts "a run with no skill called is refused a score"
- **W502** When the report holds a run that was not scored, the Markdown shall show it as `NOT SCORED` in the runs table and carry the line `- Not scored: <k> of <runs> (no skill called)` under the `Passed` line, the JSON's `summary.total` shall carry `unscored`, and the runner's console summary shall read `<x> of <N> scored runs passed, <k> not scored (no skill called)`.
  Proof: evals/score.test.ts "the report names the runs it refused to score"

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
- `totalLine(summary)` in `score.mjs` returns the console sentence; `main` prints it.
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

- [ ] the runner loads the bundled plugin, test seen red first · Closes: W500
- [ ] the scorer refuses a no-skill run, the totals leave it out, the report and console line name it, tests seen red first · Closes: W501, W502
- [ ] one real proof run within Pau's budget, its `skills called` recorded · waits on boxes 1 and 2 · Closes: the third outcome
