# batuta-plan

Tracker: none
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> Si, pero no modifique el diseño que tenemos

## Reading

Fourth of the five improvements of Batuta that the user accepted: to see it while it happens, and not at the end, when an agent changes files that its plan did not name; inside the card that exists.

## Decision log

### Session 2026-12-30
- Q: what is the plan? → A: the line `Touches:` of the change's document, that Libretto writes with the approach (assumed)
- Q: and with a Libretto that does not write it yet? → A: nothing is said: without a line there is nothing to leave (assumed)
- Q: does Atril stop the agent? → A: no: it leaves the question written in the box, that the person sends (assumed)
- Q: whose lines are the plan, when a folder holds documents of other changes? → A: only those of the folders this work changes (assumed)
- Q: is Claude asked? → A: no: the names of the files are compared (assumed)

## Outcomes

- I see on the card that a work is changing something that its plan did not name, and what.
- With one press the question of why is written, and I send it or change it.

## Scope boundaries

In: the cards of Batuta on the Mac. Out: stopping an agent, undoing what it changed, judging whether leaving the plan was right, a notice of the Mac, works without that line, the phone, the text of Libretto (its own change).

## Constraints

- Nothing outside the cards; nothing that Claude has to be asked.
- No more git than the radar already runs.

## Prior decisions

- **The plan is what its document says at this moment**, 2026-12-30: an agent that adds a file to the line, saying why, has not left it.
- **Leaving the plan informs; it stops nobody** (assumed), 2026-12-30.
- **What Batuta writes for the person goes to the box, and the person sends it** (assumed), 2026-12-30, as W1836.

## Task breakdown

- What a work changes outside its plan.
- The line and its press.

## Verification criteria

- **W1837** `atril:radar:outside` shall answer, for each work of W166, the paths from the repository's root that the work changes, by the same reading of W167 and with no other git, and that its plan does not cover, sorted. The plan is every line `Touches:` at the start of a line and outside a fence in the `proposal.md` of the folders of `.agents/changes` where that same reading says the work changes something, read as W310 reads those documents, one that cannot be read left aside; all of them together: entries apart by spaces, without the quotes, backticks, commas or stops around them nor a `./` or `/` before them, one that starts with `!` leaving out, that always wins, and one left aside that has over 300 characters, `..`, more than 8 `*` or more than 2 `{`. A path is covered when an entry without `!` takes it and none with `!` does; an entry takes a path that is the same, that is inside it as a folder, with or without its last `/`, or that `path.matchesGlob` says it matches, a name that starts with a dot too, and with brackets and parentheses as plain characters. It shall never name a repository inside the work, what is under `.agents/`, a test (a segment `test`, `tests`, `__tests__` or `e2e`, or a name with `.test.`, `.spec.` or that ends in `_test` before its extension) nor a lock file (`package-lock.json`, `npm-shrinkwrap.json`, `yarn.lock`, `pnpm-lock.yaml`, `bun.lock`, `bun.lockb`, `composer.lock`, `Cargo.lock`, `go.sum`, `Gemfile.lock`, `poetry.lock`, `uv.lock`, `Podfile.lock`). A work whose lines have no entry without `!`, or with no line, shall have none; one whose reading is too slow, what was known (W1792). Over MCP `list_off_plan` answers the same, and does not ask. Ceiling: one test holds a case per clause.
  Proof: src/main/radar.test.ts what a plan does not name is told
  Proof: src/main/radar.test.ts an entry of a plan is read as it is written
- **W1838** While W1837 names files of a work on Batuta, its card shall show, at its foot, before the lines of W1835, one line: «It leaves its plan: {file}», the file by its last segment, with «+{n}» for the others, and its `title` with the whole paths; asked at once and every 10 s, only while Batuta is on screen, and with what was known kept when an answer fails. With none, nothing. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-plan.test.tsx a card says what its plan did not name
- **W1839** Where that work can be written to (W1812), the line shall have the button «Ask it why», named with the work, that does with the box what W1836 does, five paths at most as there, with «You are changing files that your plan did not name: {files}. Tell me why, and add them to the plan if they are needed.» in place of its message. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-plan.test.tsx why is asked from the box

## Approach

### Summary

The radar already knows which files each work changes; what is new is a line of the document to compare them with, and one line in the card.

### Technical context

`radar()` in `src/main/radar.ts` keeps the footprint of each work in `last`, read through the watcher of its folder (W167); `serveRadar` registers its channel. `Clash.tsx` writes in the box for one work (`leave`, `said.left`, W1836) and is the foot of the card. Node's `path.matchesGlob` is in Electron 45. Blast radius: `src/main/radar.ts`, `src/preload/index.ts`, `api.ts`, `src/main/mcp/tools.ts`, `src/renderer/radar.ts`, `src/renderer/batuta/Clash.tsx`, `Batuta.tsx`, `mockApi.ts`, `styles.css`, `src/preload/i18n-es.ts`, `.agents/user-map.md`.

### The approach

The globs of the plan join the footprint, so that they are read when the footprint is and a quiet work costs nothing. The footprint already says which folders of `.agents/changes` are this work's: those it inherits, and its own once landed, are not a plan. The channel answers from the same round as `radar.get`: two questions at once share it. In the window, the writing in the box that `Clash.tsx` has becomes a function of both lines.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Asking Claude whether what it does fits its plan | it costs on every look, for an answer that a list of names gives |
| Reading the files named in the prose of the approach | a file named to say that it will not change would count as planned |
| Adding it to what `radar.get` answers | its shape is one list per work of other works, and three places read it |

### Risks

| Risk | What catches it |
|---|---|
| Plans too narrow, and a line on every card | tests, lock files and `.agents/` do not count, and the agent may add a file to the line |
| Nobody has a Libretto that writes the line | nothing is shown, and nothing breaks |

### Validation and rollback

`pnpm check`, mutation on the changed files, photos at 1440 and 900 px in both themes, a video. One revert; nothing is kept on disk.

### Complexity deliberately kept

None.

## Checklist

- [x] a card says what its plan did not name, and why is asked from the box · Closes: W1837, W1838, W1839
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), radar.ts 91.3% (137/150), Clash.tsx 97.3% (71/73), radar.ts 100.0% (7/7); survivors justified in the allowlist
