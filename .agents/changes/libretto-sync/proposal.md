# Each new Libretto comes in by itself

Tracker: conversation
Targets: delivery
Touches: .github/workflows/libretto.yml scripts/delivery.test.ts
Durable decisions: the ones in Prior decisions below

## The ask

«¿Es posible hacer que cada vez que se sube a GitHub una versión de libretto actualice atril con la nueva de libretto automáticamente?» (30 December)

## The reading

Atril carries its own copy of Libretto. It is brought by hand, and it was two versions behind without anybody knowing.

## Decision log

### Session 2026-12-30

- Q: merged by itself or left as a request? → A: by itself, once every gate is green: he asked for automatic (assumed). If wrong: the job `land` opens a request in place of pushing
- Q: when it does not pass? → A: an issue, never a red run, since each one mails him (assumed)

## Outcomes

- Within the hour of a new version of Libretto, main of Atril has it, or an issue says why not.

## Scope boundaries

In: the copy inside Atril's repository. Out: the Atril already installed, that gets it with its next version; an Atril that updates its Libretto while running would run on each Mac what nobody has tried with it.

## Constraints

- No new secret nor token: GitHub's own. What it pushes starts no other workflow, so the next version's request names the new Libretto from the following ordinary merge on. No red run. Actions by commit (D2).

## Prior decisions

- **What tries the new version has no token that writes**, 2026-12-30. Another job, that runs nothing of it, copies it again at the same commit and pushes.
- **Asked each hour, not told by Libretto**, 2026-12-30: being told needs a token of one repository kept in the other.

## Task breakdown

- the workflow

## Verification criteria

- **D2** (amended) Every workflow shall name each action from outside by its commit; `ci`, `release` and `libretto` shall start with a token that only reads, and a job of theirs that writes shall say what. The crash reports' one keeps its own token (crash spec).
  Proof: scripts/delivery.test.ts a workflow trusts no moving name and starts reading only
- **D6** Each hour, and when asked by hand, GitHub shall look at Libretto's last version; unless Atril carries that one or a later one, it shall copy it at that commit, put it through the gates of `ci` and, only with all of them green, put it on `main`, and nothing else with it. Ceiling: the test reads the workflow; the first new version is the first full run.
  Proof: scripts/delivery.test.ts a new Libretto comes in only through the gates
- **D7** If a new version fails a gate, tried three times each test, or `main` refuses it without having moved, then GitHub shall open an issue that names it and links the run, leave `main` as it was, and not try that version again while the issue is open; no run of this workflow shall end red, and a failure of the network shall only wait for the next hour. Ceiling: as D6.
  Proof: scripts/delivery.test.ts a new Libretto comes in only through the gates

## Approach

### Summary

One workflow of four jobs: look, try, land, tell.

### Technical context

GitHub Actions, `scripts/bundle-libretto.mjs`, that copies from a clone at `~/gitrepos/libretto-automata`. Blast radius: one new file and its test.

### The approach

`look` compares the commit of the last release with the `version` of `plugin.json`. `try` bundles and runs the gates with a token that reads. `land` bundles again and pushes to `main`. `tell` opens the issue. Each job has `continue-on-error`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A pull request opened by the workflow | those opened with GitHub's own token run no checks, and it would wait for a person |
| Libretto tells Atril | a token to keep and to renew |

### Risks

| Risk | What catches it |
|---|---|
| `main` moves meanwhile | the push is refused and the next hour tries again |
| A version that passes the gates and works badly | accepted: one revert, and the issue of the revert stops nothing else |

### Validation and rollback

`actionlint`, the test, and one run by hand after merging, with nothing new to bring. Rollback: delete the file.

### Complexity deliberately kept

The copy is made twice, for the token.

## Checklist

- [x] a new version comes in through the gates, or an issue says why · Closes: D2, D6, D7
  Evidence: delivery.test.ts 6 of 6, actionlint clean, the comparison asked to the real repository · Mutation: not run — a workflow and its test, no source
