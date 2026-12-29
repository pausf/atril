# lessons-debt

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> mira las cosas nueva de libretto para meterlo en atril

## Reading

Libretto's `libretto lessons` (enforce-checks, 17 Dec) counts the lessons in `.agents/lessons.md` that never became a check (a `Check:` line naming a test, hook or lint). Atril's Lessons panel (`readLessons`) lists lessons but not that debt. Show the count and which lessons are prose-only, with the bundled CLI as the source.

## Decision log

### Session 2026-12-29

- Q: which lessons are «without a check»? → A: the ones `libretto lessons` names, `BROKEN` and `DEBT`: the set its `--check` calls «without a working check». Open ones (not spent yet) and old prose it only counts, so they are not marked (assumed)
- Q: and the checks Atril writes as `file «name»`, that the CLI cannot read (it looks for a word that starts with `«`)? → A: they are not marked: the CLI has no verdict on them, and saying they have no check would be false; `src/main/rules.test.ts` already holds them (assumed)
- Q: count from the CLI's summary line or from the marks? → A: from the marks, so the number and what is marked always agree (assumed)
- Q: one lesson only? → A: «The only lesson has no check yet» (assumed)
- Q: and MCP? → A: `project_lessons` answers the same channel, so `noCheck` comes with it; its description says so (assumed)

## Outcomes

- On the Libretto screen I see how many lessons of the repo are still only words, and which ones.
- With no CLI, or an old one, the panel is as before and says nothing.

## Scope boundaries

In: one line above the list, a grey mark on each such lesson, `noCheck` in what `project_lessons` answers.

Out: a new screen or colour, filtering or ordering by it, running `--check`, counting open or old prose lessons, changing the Libretto CLI.

## Constraints

- The CLI is the source of truth: the bundled `libretto` goes first in PATH (W1141).
- No Claude call; reading only.

## Prior decisions

- The CLI prints no JSON: its `BROKEN` and `DEBT` lines are matched to an entry by its heading and the reason, since headings repeat (assumed, 2026-12-29). Ceiling: a change in how the CLI words those lines marks nothing.
- `file «name»` checks are left unmarked until the CLI reads them (assumed, 2026-12-29). Ceiling: a dead one of that shape is not shown here.

## Task breakdown

- ask the CLI and mark the lessons it names
- say it on the screen and through MCP

## Verification criteria

- **W1719** When `readLessons` has at least one entry, it shall run `libretto lessons` in the repo, waiting 2 s at most, and give `noCheck: true` to the lessons that its `BROKEN` and `DEBT` lines name, and to no other; with no entry it shall run nothing.
  Proof: src/main/libretto.test.ts the lessons the CLI names have no check
- **W1720** Where several entries have the same heading, a `BROKEN` line shall mark those whose last `Check:` line gives its reason, and a `DEBT` line those with no `Check:` whose last `Resolved:`, with the lines it wraps onto, says neither one-off nor flow defect.
  Proof: src/main/libretto.test.ts entries with one heading are told apart by the reason
- **W1721** A `BROKEN` line whose missing name starts with `«` shall mark nothing.
  Proof: src/main/libretto.test.ts a check written with angle quotes is not judged
- **W1722** If `libretto lessons` ends with another code than 0, or what it prints does not start with `lessons: `, then `readLessons` shall answer as it does without the CLI, with no error.
  Proof: src/main/libretto.test.ts with no CLI or an old one the lessons are as before
- **W1723** While n lessons of the repo have `noCheck` and n is more than 0, the Lessons section shall say over the list how many of the total have no check yet, in the singular when n is 1, and «La única lección aún no tiene comprobación» when the total is 1; with n 0 it shall say nothing of it.
  Proof: src/renderer/libretto.test.ts how many lessons have no check is said over the list
- **W1724** A lesson with `noCheck` shall show a grey mark «sin comprobación» beside its change, and the others none.
  Proof: src/renderer/libretto.test.ts a lesson with no check carries a grey mark
- **W1725** The MCP tool `project_lessons` shall say in its description that `noCheck` marks the lessons without a working check.
  Proof: src/main/mcp/tools.test.ts the lessons tool says what noCheck means

## Approach

### Summary

`readLessons` (`src/main/libretto.ts`) asks the CLI after reading the file and sets `noCheck` on the `Lesson`; the screen counts the marks. The MCP tool passes through the same handler.

### The alternatives it beat

- Deciding in Atril which checks resolve: two judges of one rule.
- The summary's counts: a number with no lesson to point at.

### Risks

- The CLI's wording changes: nothing is marked, the panel is as before.

## Checklist

- [x] W1719 W1720 W1721 W1722 `readLessons` asks the CLI, tests first
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: libretto.ts 96.1% (73/76), tools.ts 100.0% (0/0), Libretto.tsx 100.0% (22/22); survivors justified in the allowlist
- [x] W1723 W1724 the line and the mark, with Spanish
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: libretto.ts 96.1% (73/76), tools.ts 100.0% (0/0), Libretto.tsx 100.0% (22/22); survivors justified in the allowlist
- [x] W1725 the MCP description
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: libretto.ts 96.1% (73/76), tools.ts 100.0% (0/0), Libretto.tsx 100.0% (22/22); survivors justified in the allowlist

## Review findings

- should-fix · rare · sticks: a lesson read as words was not marked when a later paragraph said «one-off» or «flow defect». Fixed: only the last `Resolved:` and the lines it wraps onto are read.
- should-fix · rare · sticks: with two `Resolved:` lines the first was read, and the CLI reads the last. Same fix.
- nit · rare · sticks: a `## ` heading that is no lesson. No ledger has one; its ceiling is named in the code.
- nit · rare · self-heals: a CLI that hangs held the section for 5 s. Now 2 s; accepted, it takes 43 ms with 731 lessons.
