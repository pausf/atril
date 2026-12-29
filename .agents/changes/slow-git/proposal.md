# slow-git

Tracker: none
Targets: workspaces
Durable decisions: none

## The ask, verbatim

> The periodic reads of git get a time limit; one that runs out counts as «could not be read», keeps what was last known
> on screen, and is asked again in the next round. A round does not start for a work whose previous read is still going,
> and at most a small fixed number of works are read at once. Never a default timeout for everything that uses `run`.

## Outcomes

- A git that hangs no longer holds its reader for ever, nor do reads pile up behind it.
- A press that shares one of those reads fails in 30 s and says so, instead of waiting for ever.

## Scope boundaries

In: the reads of git that are asked again by themselves (clash radar, worktrees, the Code tab, the panel's boxes and new
tests, the QA report's HEAD, the merged sweep, the check of stuck works), and the presses that read through the same
paths: publishing the QA or preparing it, the «Create MR» page, a file of the Code tab, «Open in the editor», a box's
diff; the away card reads boxes too, and is not shown when that fails. Out: clones, fetches, pushes, merges, worktree
creation and removal, agents' commands; any other read asked by a press, or by a file event (`watchFlow`, `stageOf`).

## Constraints

- No new dependency, no Claude call, no new text.

## Prior decisions

- Who reads by itself, N works, W worktrees. Status (2 s) reads tmux and no git, and already runs one at a time.
- Clash radar, every 10 s, no guard: up to 6 gits a work (rev-parse, merge-base, three of the diff, grep), all works at
  once, so 120 processes and 60 at a time with 20; none while nothing changed in the last 30 s, up to twelve works. Past
  twelve, F48 closes the watcher of the one asked longest ago, so every round computes all of them again.
- Worktrees, every 10 s while seen, no guard: 2 gits a project and 2 a worktree with a change folder, every project at
  once.
- Code tab (3 s), boxes and new tests (3 s from Build on), QA report (3 s): one selected work or those on screen; the
  window already asks one at a time, save the board's live tests (5 s).

## Task breakdown

- the limit, and each periodic read through it
- one round at a time, four at once

## Decision log

- 2026-12-29: the limit is 30 s: a diff of a large tree on a cold disk takes seconds, not half a minute (assumed).
- 2026-12-29: a read out of time is stopped with SIGTERM, not SIGKILL: `git diff` takes `index.lock` to refresh the index,
  even with `GIT_OPTIONAL_LOCKS=0`, and git 2.49 removes it on SIGTERM and leaves it on SIGKILL (measured).
- 2026-12-29: «a work» of the worktrees round is its project, which is what git is asked about (assumed).
- 2026-12-29: forty watched works: on a Mac16,1, 80 recursive `fs.watch` over 40 worktrees cost no file descriptor,
  under 2 MB and no CPU in 30 s at rest (1,000 writes and a commit: 84 ms).
- 2026-12-29: past forty, a place is taken only from a work nobody asked for in 30 s, so a round keeps its own.
- 2026-12-29: the QA report gets the limit and no guard of its own: it reads one ref (assumed).

## Verification criteria

- **W167** (amended) While nothing counted (F46) changed in any workspace and there are forty at most (F48), asking the radar again within 30 s of the last computation shall run no process; after that, each workspace computes again at most once per 30 s.
  Proof: src/main/radar.test.ts the radar costs nothing while nothing changes
  Proof: src/main/reads.test.ts thirteen quiet works cost nothing on the second round

- **W1790** When a git read asked through a path that is asked again by itself has not ended after 30 s, whether asked by itself or by a press of W1797, main shall stop it with SIGTERM and take nothing it said; no other command shall gain a limit.
  Proof: src/main/reads.test.ts a read that runs out of time is no answer
  Proof: src/main/run.test.ts a read out of time is told to stop so it can clean up
- **W1791** While main reads git for the clash radar, the Code tab, the panel's boxes and new tests, the QA report, the card of a finished work or a repo's Libretto, each of those reads shall be under W1790's limit.
  Proof: src/main/reads.test.ts every read asked over and over has a time limit
  Proof: src/main/reads.test.ts what is asked each time a work is looked at has a time limit
  Proof: src/main/reads.test.ts a watch whose git hangs is not kept
  Proof: src/main/reads.test.ts a watch is armed under the limit whoever opens it
  Proof: src/main/reads.test.ts a listing of a closed box that took too long is asked again
  Proof: src/main/reads.test.ts a listing of a box diff that took too long is asked again
- **W1792** When a work's radar read, or a project's worktrees read, runs out of time, main shall answer for it what it last knew, or nothing when it never read it, and ask again in the next round; what it knew of a work or project that is gone shall be dropped.
  Proof: src/main/reads.test.ts a work whose radar read takes too long keeps what was known
  Proof: src/main/reads.test.ts a project whose git takes too long keeps its worktrees
  Proof: src/main/reads.test.ts what was known of a work that went is dropped
  Proof: src/main/reads.test.ts what was known of a project or work that went is dropped from the worktrees
- **W1793** While a round of the radar or of the worktrees is going, whoever asks for one shall get that round's answer and no other shall start.
  Proof: src/main/reads.test.ts the radar reads four works at a time and one round at a time
  Proof: src/main/reads.test.ts the worktrees of four projects are read at a time and one round at a time
- **W1794** While a round of the radar reads works, or one of the worktrees reads projects, main shall read four of them at once at most.
  Proof: src/main/reads.test.ts the radar reads four works at a time and one round at a time
  Proof: src/main/reads.test.ts the worktrees of four projects are read at a time and one round at a time
- **W1795** When a read of the merged sweep runs out of time, that work shall stay as it was, with no reason said of it, and the sweep shall go on with the rest; a commit read of the stuck check that does shall be said as unread.
  Proof: src/main/reads.test.ts a merged work whose git hangs is left as it was and the rest are swept
  Proof: src/main/reads.test.ts a slow list of ignored files is not said as ignored files
  Proof: src/main/reads.test.ts a default branch that takes too long to read ends the sweep for that work
  Proof: src/main/reads.test.ts commits that take too long to read are said as unread
- **W1797** When a press that reads git fails to read, the window shall say it could not and leave a way to press again.
  Proof: src/renderer/qa-publish.test.ts a press that git did not answer says so and can be pressed again
  Proof: src/renderer/mr/create.test.ts the page of a new mr
  Proof: src/renderer/code.test.ts the changed files and their lines show in the panel
  Proof: src/renderer/flow/boxes.test.ts a diff that could not be read says so and is asked again on a press
  Proof: src/main/flow/changes.test.ts a diff that git could not give is an error, not a file with no changes

## Approach

### Summary

A wrapper of the runner for those reads alone, that throws when the time is out, so no parser takes half an answer for one.

### The approach

`reading(run)` in `run.ts` adds the limit and the signal, and throws `TooSlow`: nothing is saved by `quietly`, and the
window's own calls already keep what they had when one rejects. The radar and the worktrees keep their last answer for
the one that threw, share a round while it goes and go through `pool` (`forge/mrs.ts`) four at a time.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a default timeout in `run` | clones, pushes and installs may be long |
| return code 124 and let each reader look | several read a non-zero exit as «nothing changed», and would show that |
| sharing inside `quietly` | an edit during a long compute would get the older answer (F47) |

### Risks

| Risk | What catches it |
|---|---|
| a hung work holds one of the four places up to a minute, so the radar's round slows | W1790 bounds it; the next round answers with what was known |
| a work never read in time, read later, is told as a new clash | none: named |

## Checklist

- [x] the limit and the periodic reads · Closes: W1790, W1791, W1795
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-checks.ts 100.0% (11/11), cleanup.ts 100.0% (17/17), code.ts 100.0% (4/4), boxes.ts 100.0% (8/8), changes.ts 100.0% (12/12), quiet.ts 97.0% (32/33), review.ts 100.0% (3/3), libretto.ts 92.3% (24/26), qa-report.ts 100.0% (6/6), radar.ts 100.0% (21/21), run.ts 93.3% (14/15), workspaces.ts 100.0% (3/3), worktrees.ts 99.1% (105/106), Code.tsx 97.0% (32/33), BigCode.tsx 100.0% (28/28), Boxes.tsx 98.5% (67/68), NewTests.tsx 100.0% (11/11), useFlow.ts 87.5% (14/16), QaScreen.tsx 100.0% (3/3); survivors justified in the allowlist
- [x] rounds: last known, one at a time, four at once · Closes: W1792, W1793, W1794
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-checks.ts 100.0% (11/11), cleanup.ts 100.0% (17/17), code.ts 100.0% (4/4), boxes.ts 100.0% (8/8), changes.ts 100.0% (12/12), quiet.ts 97.0% (32/33), review.ts 100.0% (3/3), libretto.ts 92.3% (24/26), qa-report.ts 100.0% (6/6), radar.ts 100.0% (21/21), run.ts 93.3% (14/15), workspaces.ts 100.0% (3/3), worktrees.ts 99.1% (105/106), Code.tsx 97.0% (32/33), BigCode.tsx 100.0% (28/28), Boxes.tsx 98.5% (67/68), NewTests.tsx 100.0% (11/11), useFlow.ts 87.5% (14/16), QaScreen.tsx 100.0% (3/3); survivors justified in the allowlist
- [x] the panel keeps what it showed · Closes: W1796
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-checks.ts 100.0% (11/11), cleanup.ts 100.0% (17/17), code.ts 100.0% (4/4), boxes.ts 100.0% (8/8), changes.ts 100.0% (12/12), quiet.ts 97.0% (32/33), review.ts 100.0% (3/3), libretto.ts 92.3% (24/26), qa-report.ts 100.0% (6/6), radar.ts 100.0% (21/21), run.ts 93.3% (14/15), workspaces.ts 100.0% (3/3), worktrees.ts 99.1% (105/106), Code.tsx 97.0% (32/33), BigCode.tsx 100.0% (28/28), Boxes.tsx 98.5% (67/68), NewTests.tsx 100.0% (11/11), useFlow.ts 87.5% (14/16), QaScreen.tsx 100.0% (3/3); survivors justified in the allowlist
- [x] forty watched works that do not evict each other · Closes: W167, F48
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-checks.ts 100.0% (11/11), cleanup.ts 100.0% (17/17), code.ts 100.0% (4/4), boxes.ts 100.0% (8/8), changes.ts 100.0% (12/12), quiet.ts 97.0% (32/33), review.ts 100.0% (3/3), libretto.ts 92.3% (24/26), qa-report.ts 100.0% (6/6), radar.ts 100.0% (21/21), run.ts 93.3% (14/15), workspaces.ts 100.0% (3/3), worktrees.ts 99.1% (105/106), Code.tsx 97.0% (32/33), BigCode.tsx 100.0% (28/28), Boxes.tsx 98.5% (67/68), NewTests.tsx 100.0% (11/11), useFlow.ts 87.5% (14/16), QaScreen.tsx 100.0% (3/3); survivors justified in the allowlist
- [x] a press that fails says so · Closes: W1797, W1126
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-checks.ts 100.0% (11/11), cleanup.ts 100.0% (17/17), code.ts 100.0% (4/4), boxes.ts 100.0% (8/8), changes.ts 100.0% (12/12), quiet.ts 97.0% (32/33), review.ts 100.0% (3/3), libretto.ts 92.3% (24/26), qa-report.ts 100.0% (6/6), radar.ts 100.0% (21/21), run.ts 93.3% (14/15), workspaces.ts 100.0% (3/3), worktrees.ts 99.1% (105/106), Code.tsx 97.0% (32/33), BigCode.tsx 100.0% (28/28), Boxes.tsx 98.5% (67/68), NewTests.tsx 100.0% (11/11), useFlow.ts 87.5% (14/16), QaScreen.tsx 100.0% (3/3); survivors justified in the allowlist

## Review findings

- should-fix: a listing of a closed box that timed out stayed rejected until restart: only answers are kept.
- should-fix: a slow list of ignored files was said as «ignored files»: `TooSlow` passes through that catch.
- should-fix: the stuck check killed `git log` with SIGKILL: SIGTERM, and the test reads it.
- should-fix: a watcher armed by a reader with no limit held every later one: armed under the limit for all.
- should-fix: the sweep's read of the default branch had no limit: limited, the fetch keeping its own.
- should-fix: an `{ error }` answer took away the list of new tests: a list on screen outlives it (W1126).
- should-fix: presses gained the limit unsaid, and some ended mute or with their button held: W1797.
- should-fix, found by driving the app: the card of a finished work and a repo's Libretto read git with no limit on each selection, and the processes piled up. Under the limit; the counts of every repo ask git nothing.
- should-fix, found by driving the app: a diff that git refused was told as «this file has no changes any more», and its error card left an empty black box and did not say what it stops. It throws, the box goes and the card says it.
