Targets: workspaces
Queued: 2026-12-30
Durable decisions: the one in Prior decisions below

# QA with the dock

> «Perfecto me gusta, entonces la de QA la tienes que modificar tb» · «La sección de QA que sea como el trabajo con los agentes arriba worktree etc» · «No los trabajo los necesito grande con la info del worktree»

## Reading

With the dock chosen, QA has the shape of Work: the works in a column of large cards with how their QA went, what is being tested in the middle, live, and what the change promises at the right.

## Decision log

### Session 2026-12-30
- Q: works above or beside? → A: beside, as in Work, for the height
- Q: QA by worktree? → A: the worktrees are shown, the QA is still of the work: main tests one folder for each work (assumed)

## Outcomes

One screen says what fails, in which work, shows the devices while they are tested, and has every button QA had.

## Scope boundaries

In: the layout of QA with the dock. Out: testing each worktree apart, recording from here, asking for a test in words, the times before; the usual look, which does not change.

## Constraints

Nothing QA does today is lost. The reports are asked for as the list of all the tests does: every 3 s and only on screen.

## Prior decisions

- QA with the dock is the same screen in another order: one component with the state, so a fix of one look is a fix of both.

## Task breakdown

- the works with their QA, the middle with the live devices, the right with the promises

## Verification criteria

- **W1883** While the dock is chosen, QA shall have its works in a column, those that fail first: each with its name, project, branch, worktrees, a mark for each criterion, how many fail, pass or are untested and since when; the first is open unless a notice asked for another, and pressing one opens it; above them, buttons with how many works fail, are untested and pass leave only those.
  Proof: src/renderer/dock/qa.test.tsx the works of qa say how each went
  Proof: src/renderer/dock/qa.test.tsx only those that fail are left
- **W1884** While the dock is chosen, the middle of QA shall show the devices under test live, with taking control of them; with none, what would be opened and a button to test it live; below, how it is opened and the captures.
  Proof: src/renderer/dock/qa.test.tsx what is tested is seen live
  Proof: src/renderer/dock/qa.test.tsx with nothing live there is a button to start
- **W1885** While the dock is chosen, the right of QA shall say what the change promises and how each point went, with its steps, before and after, trying it again, seeing how and marking it as a bug, and buttons to have it fixed, to test all again, to open the chat and to publish on the MR.
  Proof: src/renderer/dock/qa.test.tsx each promise has its buttons

- **W1886** While the dock is chosen, each work of QA shall say where it is tested, Web, Android or iPhone, by its chosen target and the phones tested along with it, and each device seen live shall have its name and its shape.
  Proof: src/renderer/dock/qa.test.tsx each work says where it is tested

## Approach

`QaScreen` keeps its state and gets `dock`: its pieces are named and placed in three columns, or in today's order without it. The cards are `dock/QaWorks.tsx`, with the reports of `useReports`; the worktrees come out of `Works` as `dock/WorkTrees.tsx` for both. The live devices are the chat's `useLive` and `LiveCard`. The promises are `QaRun`, that already fixes, repeats and compares; it takes the two buttons it lacks.

| Alternative | Why not |
| --- | --- |
| Another screen for the dock | twice the state of launching, publishing and targets, that would part ways |
| The cards of `Works` as they are | they say how the agent goes, not how its QA went |

Risk: two requests for a report at once for the open work. Both only read a file.

## Checklist

- [ ] QA in three columns with the dock · Closes: W1883, W1884, W1885, W1886
