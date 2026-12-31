# Skills as the plan of the factory, with the dock

Targets: skills
Durable decisions: the two in Prior decisions below

## The ask

"Skills como diagrama de fábrica" (Pau, 2026-12-31) and, on 30 December: "la de skills estaría bien que se vaya creando diagrama o uml con el software Factory que se va creando según las skills que tienes activadas para ver cómo funciona el flow".

## The reading

Skills is a list of names. Nothing says when each one acts in a task, nor what changes when one is turned off.

## Decision log

### Session 2026-12-31
- Q: what is the path? → A: Libretto's ten steps, the ones Atril brings, from the task to the MR (assumed, as in the sketch)
- Q: how does Atril know which step a skill of one's own helps in? → A: by the words of its name and description, a fixed list in the code; Claude is not asked (assumed; if it is wrong often, a choice by hand is the next change)
- Q: and what fits nowhere? → A: «In every step», with the ones of Libretto that act in all (assumed)
- Q: can a step of Libretto be turned off? → A: no, Atril brings them read-only (K14); one that is missing is stepped over (assumed)
- Q: does the list go? → A: no: «Factory», «Installed», «To install»; the factory first (assumed)
- Q: in the usual design? → A: no (assumed, by «el de siempre»)

## Outcomes

- Opening Skills with the dock one sees the path of a task, what helps in each step, and which works are in each one now.
- Turning one off there, its place says so at once.

## Scope boundaries

In: the view, with the dock. Out: moving a skill to another step by hand, the skills of plugins one by one, the phone, the usual design, how the list works (K5 to K53).

## Constraints

- It spends nothing: no call to Claude.
- Whatever is on or off is as the list says it, read from the same place.
- It reads as a list of steps without seeing the drawing; colour never alone.
- With eighty skills it is still a plan: each step shows a few and says how many more.

## Prior decisions

- The step of a skill comes from a fixed list of words, tried in order; the first that is in its name wins over any in its description.
- The steps are the ten skills of Libretto that end in a merge request, with their plain names.

## Task breakdown

- which step each skill helps in
- the plan, with its helpers and its works

## Verification criteria

- **K45** (amended) The Skills screen shall be titled «Skills y comandos» and hold two tabs, «Instaladas {n}» (n = the items) and «Por instalar {n}» (n = the plugins the catalog offers and are not installed; no number until the catalog answers), the first selected on opening, but with the dock (K55); ← and → shall move between them. One search box shall serve these two and keep its text when the tab changes; when nothing installed matches, the empty message shall also offer «Buscar entre las que no tienes», which changes tab with the search kept. Changing tab shall close an open detail, asking first when it holds unsaved text (K24).
  Proof: src/renderer/skills/room.test.tsx two views share one search
- **K54** When asked which step a skill or command helps in, the window shall answer by the first of these lists, in this order, that has a word of its name, and with none by the first that has a word of its description, whole words in either case: the review of the work (review, audit, lint), the merge request (pr, mr, pull, merge, changelog, release), saving (commit, commits, git, worktree, worktrees), building (test, tests, testing, debug, debugging, build, implement, refactor, simplify, migration), finding (jira, issue, issues, ticket, tickets, backlog), agreeing (spec, specs, design, figma, requirements, interview), planning (plan, architecture), splitting (tasks, checklist, split), presenting (doc, docs, document, readme, slides, report, video); or that it helps in all, when there is none.
  Proof: src/renderer/skills/steps.test.ts the step of a skill comes from its name, then from its description
- **K55** While the design is the dock, Skills shall open on «Factory», before «Installed» and «To install» (K45), and the arrows shall move among the three; it shall have neither the search, nor the filters, nor the order. It shall hold, between «Task or idea» and «MR ready», ten steps in order: Libretto's eight (K46) with `review-spec` after `write-tasks` and `create-pull-request` last, each with its plain name, its skill's name and a press that opens its detail (K7), and «Your yes» between the review of the contract and the build. A step whose skill is missing or broken shall be drawn as stepped over, say that it is missing and not be pressable. In the usual design there shall be no «Factory».
  Proof: src/renderer/skills/factory.test.tsx with the dock the ten steps are a path
  Proof: src/renderer/skills/factory.test.tsx the usual design opens on the list
- **K56** Each step shall list the personal and project skills and commands that help in it (K54) and that are neither shadowed nor broken: those on (K5), then «Only when you call it», then those off, and in each the ones with most uses in 30 days first (K37) and then by name, or by name while the use is not known; four at most and how many more, that a press shows and hides; one that is not on shall say how it is in words. The pieces of Libretto that are not steps, and those that help in all, shall be in «In every step», in the same way. A press on one shall open its detail, where it is turned on or off, edited, copied or deleted as in the list, and the plan shall show what that changes.
  Proof: src/renderer/skills/factory.test.tsx each step has what helps in it
  Proof: src/renderer/skills/factory.test.tsx one turned off says so in its place
- **K57** Each step shall show the works, neither merged nor stopped, that are in it by their stage: `intake` in finding, `spec` in agreeing, `plan` in planning, `build` in building, `done` in the review of the work and `landed` in the merge request; two at most and how many more; a press shall open the work. One without Libretto, or whose stage is not known, shall be in none.
  Proof: src/renderer/skills/factory.test.tsx the works are in the step they are at

## Approach

### Summary

A third view of `Skills`, `Factory.tsx`, drawn with an ordered list and CSS; it is given the items, the use and the function that opens a detail, that the screen already has.

### Technical context

`src/renderer/skills/{Skills,Room,Factory}.tsx`, new `src/renderer/skills/steps.ts`, `src/renderer/App.tsx` (design, works and stages), styles, Spanish. Tests in jsdom.

### The approach

`steps.ts` holds the ten steps, the list of words and the stage each step stands for. `Factory` is an `ol` in a grid of five columns; the arrows are borders of each `li`, and under 1000 px it is a single column. The detail is today's `SkillDetail`, beside the view as it is beside the list.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| an SVG with fixed places, as in the sketch | it does not fit at 1000 px, and names are cut |
| Claude sorts the skills | it spends the plan for what a few words say |
| a library for diagrams | ten boxes in a row need none |

### Risks

| Risk | What catches it |
|---|---|
| a word that is in half of the descriptions | the name goes first; the test has the traps found among real names |
| a hundred skills | four and «more»; seen in the app with eighty made-up ones |

### Validation and rollback

Red first; driven in the app at 1440, 1000 and 760 px, light and dark, with a made-up home. One revert, nothing kept changes.

### Complexity deliberately kept

None.

## Checklist

- [x] which step each skill helps in · Closes: K54
  Evidence: skills tests 62/62, window tests 1603/1603, typecheck and lint green · Mutation: Factory.tsx 99.5% (185/186), steps.ts 98.6% (69/70), App.tsx 100.0% (13/13), Room.tsx 100.0% (9/9), Skills.tsx 97.1% (33/34); survivors justified in the allowlist
- [x] the plan, with its helpers and its works · waits on box 1 · Closes: K45, K55, K56, K57
  Evidence: skills tests 62/62, window tests 1603/1603, typecheck and lint green · Mutation: Factory.tsx 99.5% (185/186), steps.ts 98.6% (69/70), App.tsx 100.0% (13/13), Room.tsx 100.0% (9/9), Skills.tsx 97.1% (33/34); survivors justified in the allowlist
