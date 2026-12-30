# Atril at rest costs little

Tracker: conversation
Targets: workspaces
Touches: src/renderer/poll.ts src/main/cost.ts src/main/radar.ts src/main/subagents.ts src/renderer/radar.ts src/renderer/flow/useFlow.ts src/renderer/chat/Team.tsx src/renderer/board/useTests.ts
Durable decisions: the ones in Prior decisions below

## The ask

«Sigue mejorando atril en fluidez, batería, y encuentra bugs» (30 December). This change is the battery; what is smooth to the eye comes with it only where the same work was the cause.

## The reading

Atril asks the same things again and again, also with nobody looking and with nothing new: it reads the last megabyte of every conversation each 30 seconds, runs git for every work, and tells every subagent whole every 2 seconds.

## Decision log

### Session 2026-12-30

- Q: hidden, does Atril stop looking for works that clash? → A: no, it looks once a minute: the notice «clashes» comes from there (assumed). If wrong: one number
- Q: the check of the agents every 2 seconds, slower on battery? → A: not here: notices and answers hang from it, and what it costs is not measured (assumed)

## Outcomes

- With nothing new, the poll of the conversations reads none of them.
- With the window hidden, what only paints asks nothing, and coming back shows what is new at once.

## Scope boundaries

In: the five polls below. Out: the 2 s check of the agents, the logs of activity, how messages are laid out, the threads of Batuta and the turning signs: each needs its own measure first.

## Constraints

- Nothing seen changes with the window in sight. No new dependency, no setting.
- What is kept in memory goes with what it was read from.

## Prior decisions

- **A file with the same size and date is the same file**, 2026-12-30. Conversations only grow; the same rule the polls of cost already trust for their offsets.
- **Hidden is `document.hidden`**, 2026-12-30, as in the pods and the code: a window behind another whole one counts too.

## Task breakdown

- the reading of the context · the ids of the base · the subagents · the polls of the window

## Verification criteria

- **W912** (amended) Every 30 s, with the cost poll (W93), main shall compute each workspace record's reading and push `atril:context:changed` with the workspace id and `{ percent, window }` (or null) only when it differs from the last one pushed for that id, an id never pushed counting as null; `cost.context(workspaceId)` (`atril:cost:context`) answers the same `{ percent, window }` or null on demand, null for an unknown id. While the newest transcript of a work has the same path, size and modification time as when it was last read well, neither shall read it again.
  Proof: src/main/context.test.ts the reading is pushed only when it changes
  Proof: src/main/context.test.ts a conversation with nothing new is not read again
- **W1525** (amended) While the card or the subagents' tab can be seen (the work's screen in front and, for the tab, the panel neither folded nor a closed drawer), the window shall ask for the team when it appears and each time a subagent starts, ends or leaves the list, so once more after the last one ends, and every 2 s while any runs and the work is not stopped, and an answer for another work shall be ignored; one that cannot be seen, or with the window hidden, shall not ask, and when the window is seen again it shall ask once at once, whether any still runs or not. One test counts the calls in each case.
  Proof: src/renderer/chat/team.test.ts the team is asked only while somebody looks
  Proof: src/renderer/chat/team.test.ts nobody asks for the team with the window hidden
- **W1838** (amended) While W1837 names files of a work on Batuta, its card shall show, at the end of its head (W1844), before the lines of W1835, one line: «It leaves its plan: {file}», the file by its last segment, with «+{n}» for the others, and its `title` with the whole paths; asked at once and every 10 s, as W168 says with the window hidden, only while Batuta is on screen, and with what was known kept when an answer fails. With none, nothing. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-plan.test.tsx a card says what its plan did not name
- **W168** (amended) The header of a work whose collisions share files shall show, in the secondary grey, «Clashes in {file} · {branch}» for the first collision with files, with the last «/» segment of its first file and of its branch, or «Clashes in {file} +{n} · {branch}» where n is the total of files across all its collisions minus one, with every «{branch}: {file}», both whole, as the line's title; without shared files it shows no such line. The window asks the radar every 10 s while it is in sight and, hidden, once a minute, and at once on coming back into sight.
  Proof: src/renderer/radar.test.ts a colliding work says with whom and where
  Proof: src/renderer/radar.test.ts a work without collisions shows nothing new
  Proof: src/renderer/radar.test.ts hidden, it asks once a minute and at once on coming back
- **W1806** (amended) Under a work that is not stopped, each subagent with no end shall have a small card of its own (W1844) with the spark icon, its description (its type without one), how long it has been running, its last step and its own branch when `team` gives them, read at once and every 10 s while one runs, and with the window hidden as W1525 says. The ones that ended, once W1850 has let them go, shall be one line, «{n} finished» («{n} terminados»).
  Proof: src/renderer/batuta/batuta.test.tsx a subagent shows while it runs and folds when it ends
  Proof: src/renderer/batuta/batuta.test.tsx a subagent says its own branch
- **W1861** When main asks for a work's team, a subagent whose transcript has the same path, size and modification time as when it was last read well shall be told as it was then without reading it, its branch apart, that is asked as W1707 says, and what is kept of one no longer listed shall be dropped with the next answer. Ceiling: one test holds a case per clause.
  Proof: src/main/team.test.ts a subagent with nothing new is not read again
- **W1862** While the base of a work is a whole commit id, the criterion ids that base defines shall be asked of git once for all the works of its project on that base; an answer that failed shall not be kept, and one of a base that no work has any more shall be dropped. Ceiling: one test holds a case per clause.
  Proof: src/main/radar.test.ts the ids of a base are asked once
- **W1863** While the window is hidden, the board shall not ask every 5 s for the tests that run, and when the window is seen again it shall ask at once for those; a work whose state changes shall go on being read as it changes. Ceiling: one test holds a case per clause.
  Proof: src/renderer/board/tests.test.tsx hidden, it does not ask for the tests that run

## Approach

### Summary

Two answers kept in main by what they were read from, and one small hook that every poll of the window goes through.

### Technical context

`contextFor` of `src/main/cost.ts` reads the last 1 MiB of the newest transcript; `team` of `src/main/subagents.ts` reads each transcript whole and gives it to `memberOf`; `idsAt` of `src/main/radar.ts` runs `git grep` on the base commit. In the window, `usePolled` (`radar.ts`), `useBoxes`, `useTeam` and `useTests` are plain intervals. Tests: vitest, jsdom for the window. Blast radius: the files of `Touches:` and one new file for the hook.

### The approach

- `cost.ts`: a map by session with the path, size, date and the last answer; `stat` before reading. The window (200k or 1M) is still worked out each time, for `big` may change.
- `subagents.ts`: a map by work of maps by transcript with size, date and the member; each answer replaces the work's map. The branch asked by `branchIn` is asked as today.
- `radar.ts`: a map by project and base commit, only when the base has 40 hexadecimal digits and git answered well (0, or 1 with nothing found).
- `src/renderer/poll.ts`: `poll(ask, every, hiddenEvery?)` returns how to stop it: an interval that skips while hidden (or asks each `hiddenEvery`) and a listener of `visibilitychange` that asks at once when in sight again. The four hooks use it. `useTeam` listens also with none running, for the one that ended while hidden.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Watch each transcript | dozens of watches for files that change every second while somebody works |
| Pause everything from main with the window hidden | main's polls feed the notices, that matter most then |

### Risks

| Risk | What catches it |
|---|---|
| A file rewritten with the same size in the same millisecond | accepted: the next line corrects it |
| A poll that never wakes after hiding | each test shows the window again and counts |

### Validation and rollback

Each test is seen red first. What main reads and how many processes it starts with 25 works at rest is measured before and after, and said in the request. Rollback: one revert.

### Complexity deliberately kept

None.

## Checklist

- [x] a conversation with nothing new is not read again · Closes: W912, W1861
  Evidence: context.test.ts, team.test.ts, radar.test.ts and the hidden-window tests red, then green · Mutation: cost.ts 93.0% (40/43), radar.ts 91.1% (51/56), subagents.ts 96.9% (31/32), useTests.ts 100.0% (3/3), Team.tsx 100.0% (15/15), useFlow.ts 100.0% (5/5), poll.ts 100.0% (19/19), radar.ts 100.0% (1/1); survivors justified in the allowlist
- [x] the base is asked once · Closes: W1862
  Evidence: context.test.ts, team.test.ts, radar.test.ts and the hidden-window tests red, then green · Mutation: cost.ts 93.0% (40/43), radar.ts 91.1% (51/56), subagents.ts 96.9% (31/32), useTests.ts 100.0% (3/3), Team.tsx 100.0% (15/15), useFlow.ts 100.0% (5/5), poll.ts 100.0% (19/19), radar.ts 100.0% (1/1); survivors justified in the allowlist
- [x] hidden, the window asks for little or nothing · Closes: W168, W1838, W1525, W1806, W1863, F22, F38
  Evidence: context.test.ts, team.test.ts, radar.test.ts and the hidden-window tests red, then green · Mutation: cost.ts 93.0% (40/43), radar.ts 91.1% (51/56), subagents.ts 96.9% (31/32), useTests.ts 100.0% (3/3), Team.tsx 100.0% (15/15), useFlow.ts 100.0% (5/5), poll.ts 100.0% (19/19), radar.ts 100.0% (1/1); survivors justified in the allowlist
