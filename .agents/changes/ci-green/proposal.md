# GitHub's checks can be trusted

Targets: delivery
Durable decisions: the ones in Prior decisions below

## The ask

> «No paro de recibir correos de error que no vuelva a pasar»

## The reading

34 of the last 59 runs of `ci` failed with nothing wrong in the change. Three causes, read in their logs: GitHub had no Mac free and gave the job up after 15 minutes; `a long command is judged at once` took over 5 s of its 3; tmux could not start an agent, `fork failed: Device not configured`. Each change ran twice, on its pull request and again on `main`, and was merged without waiting for either.

## Decision log

### Session 2026-12-28

- Q: Turn the mails off, or make the checks right? → A: make them right; a red has to mean something (assumed)
- Q: On what machines? → A: Linux, which GitHub always has; the Mac's own run stays in the gates before each push (assumed)
- Q: Again on `main`? → A: no, only on the pull request, and it is not merged until they are green; whoever merges looks, and nothing in the repo holds it while `main` is not protected (assumed)

## Outcomes

- A mail about a red check means that a change is wrong.

## Scope boundaries

**In:** `ci.yml`, the README's badge, the time to judge a command, starting an agent on a busy Mac.

**Out (named):** the release's build, that needs a Mac; protecting `main`, a setting of the repo.

## Constraints

- No test is taken out nor its limit raised to get a green.

## Prior decisions

- **The checks run on Linux, once for each pull request.** A Mac on GitHub is what the tests imitate, but often there is none, and a job given up is a red like any other. Ceiling: what only happens on a Mac is seen by the gates of the person's own, before the push; on GitHub it is seen when the release is built.

## Task breakdown

- The workflow; the command; the agent.

## Verification criteria

- **D1** (amended) The checks of a pull request shall be those of `pnpm check`: the types, the lint and each of the two test projects; they shall run once for each pull request, not again on `main`, and on Linux machines.
  Proof: scripts/delivery.test.ts GitHub runs the same gates as the Mac

## Approach

### Summary

The machine that is not there is no longer asked for, and the two tests that were right about something slow or fragile get it fixed.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Asking for a Mac again when it does not come | GitHub has no such setting for a job that never began |
| Only the Mac's own gates, with no `ci` | someone else's pull request would show nothing |

### Risks

| Risk | What catches it |
|---|---|
| A test that only passes on a Mac | both projects run on a clean Linux before this lands |

### Validation and rollback

Revert this request.

## Checklist

- [x] the checks run once, on Linux · Closes: D1
  Evidence: the proofs of its criteria, red first; both projects on a clean Linux · Mutation: tmux.ts 100.0% (12/12); survivors justified in the allowlist
- [x] a long command and a busy Mac · waits on nothing · Closes: W1717, W1718
  Evidence: the proofs of its criteria, red first; both projects on a clean Linux · Mutation: tmux.ts 100.0% (12/12); survivors justified in the allowlist
