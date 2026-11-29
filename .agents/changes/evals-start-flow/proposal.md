# evals-start-flow

Tracker: GitHub pausf/atril#3 (label `dogfood`). Type: **bug** — something already built behaves wrong.

## The ask, verbatim

> Fix GitHub issue pausf/atril#3 (gh issue view 3 -R pausf/atril): headless eval runs never start the Libretto flow. First investigate without spending quota (claude --help, plugin loading, setting sources, how slash commands behave under -p). Make the report refuse to score a run whose skills called is empty. Pau approved spending quota on evals for this fix, but keep it minimal: Sonnet or Haiku only, one task, at most 2 runs per attempt, at most 3 attempts in total; never Opus or Fable. Use criterion ids W500+. Run it through the Libretto flow, open a PR against main and do not merge it.

## The report, in the reporter's words (issue #3)

- Observed: "The first real eval run (`node evals/run.mjs --model haiku --tasks add-coupon --runs 2`, PR #17) scored 0 of 2 with `skills called: none`: Claude solved the task directly in 15–22 s."
- Expected: prefixing the prompt with `/libretto:libretto-attacca` under `claude -p` starts the flow.
- Asked: "Find how a headless run loads the plugin and invokes the command (plugin dir, setting sources, slash-command handling under -p), and make the report refuse to score a run whose `skills called` is empty."
