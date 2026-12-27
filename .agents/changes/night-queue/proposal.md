# night-queue

Tracker: none
Targets: automations
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> haz todo

(said on 2026-12-24 to the list of proposals this one comes from)

## The reading

A line of tasks the person fills and starts: Atril opens the first, and when its agent stops working opens the next. For
the night, or for a morning of meetings. It is a third tab of «Automatizaciones», «En fila», filled from «Nueva tarea».

## Decision log

### Session 2026-12-24

- Q: where is it filled? → A: in the same «Nueva tarea» dialog, with a second button, «Dejar en fila»: same text, project, branch, model, effort and mode (assumed)
- Q: what starts it? → A: «Empezar la fila», each time; it is the consent to spend. Closing Atril stops the line, and opening it again does not start it (assumed)
- Q: several at once? → A: one working at a time; the next begins when that one stops working, for whatever reason (assumed)
- Q: a task that asks something at 3 in the morning? → A: it stays waiting in its work, as any other, and the line goes on: each task has its own branch from the default one, so none depends on another (assumed)
- Q: which cap? → A: the one the automations already have (`limit`, share of the week), plus the plan's 5 hours at 90 %. At either, the line stops and says so; it does not start again by itself (assumed; going on after the recharge is a later change)
- Q: does it need the automatic mode? → A: no, it uses the one chosen in the dialog; without it Libretto stops at the contract, and the dialog says so (assumed)
- Q: which approach (the fork)? → A: main holds the line and looks at it every 30 s and after each change. Lost: the window driving it, which a reload would stop; one prompt with all the tasks for one agent, which mixes branches and contexts (assumed)

- Q: a branch that two tasks want? → A: refused when it is left in line; one that already exists in the repo is used as it is, as «Nueva tarea» does (assumed; from the cold reader)
- Q: a task that leaves a server running? → A: after 30 minutes with only its own shell alive it no longer holds the line (assumed; same)
- Q: what becomes of those opened? → A: they stay in the file, the newest 50, and count for «is one working» after a stop or a restart; one that did not open keeps its text and its reason and can go back in line (assumed; same)
- Q: which kind of notice? → A: that of the automations, with their same mute; it opens the tab (assumed; same)

## Outcomes

I write four tasks during the day and leave them in line. At night I press «Empezar la fila». In the morning each has its
work in the sidebar: finished, or with its question. If the week ran short, the line stopped before the third and says why.

## Scope boundaries

In: adding, ordering up and down, removing; starting and stopping; the reasons it stops; one notice when it ends or stops.
Out: going on by itself when the plan recharges; tasks that depend on one another; Jira tasks added in bulk; starting at an
hour; merging or pushing (what Libretto does in each task is its own, and it never merges); closing the works.

## Constraints

- Nothing starts without a press in that session of Atril (the no-automatic-calls rule).
- What the window sends is validated in main; a task is opened through `openWorktree`, as any other.

## Prior decisions

- **The line is off whenever Atril opens** (2026-12-24, assumed): a press consents to the spending of that session, not to that of another day.
- **It waits for the agent to stop working, not to finish well** (2026-12-24, assumed): one question must not cost the night.

## Task breakdown

- a task is left in line from the dialog and is kept
- the line starts them one after another
- it stops where it must and says why
- the tab

## Verification criteria

- **AU11** When a task is left in line, main shall keep it in `line.json` with an id, its text of 1 to 2000 characters, its project, its branch, model, effort and mode, 50 waiting at most and no two of a project with the same branch, and refuse anything else, a branch name git would not take among it, saying what is wrong; a task that waits shall be able to go up, go down and be removed. A file it cannot parse shall be set aside with another name and never written over. Those that had their turn shall stay in it, the newest 50. Ceiling: one test holds a case per clause.
  Proof: src/main/line.test.ts a task in line is kept only when it is whole
- **AU12** While the line is on, main shall open the first task that waits, always in a worktree, otherwise as «Nueva tarea» does, and open the next only when no work the line opened is working. A work with no sign yet of its agent shall count as working for 5 minutes; one that has only its own shell alive, for 30. A task that could not be opened shall have had its turn, keep its text and say why, and the line shall go on. Ceiling: one test holds a case per clause.
  Proof: src/main/line.test.ts the next begins when the one before stops working
  Proof: src/main/automations-start.test.ts a work of the line that only waits for its own shell lets the next one go
- **AU13** The line shall be off when Atril opens, whatever the file says, and only the person's press shall turn it on; pressing stop shall start nothing more and leave the open works as they are. Ceiling: one test holds both.
  Proof: src/main/line.test.ts only a press starts the line
- **AU14** When it is about to open a task and the week's use is at the limit of the automations or beyond, or the 5 hours' at 90 % or beyond, the line shall turn off and say which; where either is unknown, or kept from a reading of more than 30 minutes ago, it shall wait and say so. Ceiling: one test holds a case per clause.
  Proof: src/main/line.test.ts the line stops at the limit
- **AU15** When the line turns itself off (nothing left to open and none working, or a limit), main shall leave one notice of the automations' type with how many it opened since the press, how many it could not and how many still wait, which opens the tab.
  Proof: src/main/line.test.ts the end of the line is told once
- **AU16** The new-task dialog, also as «Nuevo trabajo», shall offer «Dejar en fila» beside «Empezar» under the same conditions but with a text, close when it is kept, and say why when it is not, with the text still there. «Automatizaciones» shall have the tab «En fila», with what waits in order, what was opened with its state and the way to its work, those that did not open with why and a way back in line, the switch, the limit of the week, and why it stopped. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/line.test.tsx a task is left in line and the line started

## Approach

### Summary

`src/main/line.ts` holds the list, its switch in memory and a tick, over the same readings the automations use.

### Technical context

Built on `add-automations` (`automations.ts` for the file and the tick, `automations-start.ts` for the readings) and
`workspaces.ts` (`openWorktree`). Touches: `line.ts`, `automations-start.ts`, `api.ts`, `OwnTaskDialog.tsx`,
`automations/Automations.tsx`, a new `automations/Line.tsx`, the notices' types, i18n, styles, user map.

### The approach

`createLine({ open, stateOf, usage, limit, tell, changed, now })`: `get`, `add`, `move`, `remove`, `turn`, `tick`. Each change
goes through one queue, on disk before the next. `tick` reads, in order: off → nothing; a work of its own still working →
nothing; none waits → off, told; a limit → off, told; unknown → waits; else opens the first and keeps its work's id.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| the window drives it | a reload or a closed window stops the night |
| one agent with every task | one branch and one context for all; Libretto takes one task at a time |
| `automations.json` with a kind more | it has no time and runs once: every rule of the runs would need an exception |

### Risks

| Risk | What catches it |
|---|---|
| two ticks open the same task | one tick at a time; the test runs two together |
| an agent that never says a word holds the line | the 5 minutes of AU12 |

### Validation and rollback

The proofs, the real app with a fake `claude`, and mutation. One revert; `line.json` stays and nobody reads it.

### Complexity deliberately kept

None.

## Checklist

- [x] a line of tasks, filled from the dialog, started by a press and stopped where it must · Closes: AU11, AU12, AU13, AU14, AU15, AU16
  Evidence: unit and slow tests green, seen red first; the line driven in the real app with a stand-in for Claude · Mutation: automations-start.ts 100.0% (57/57), line.ts 99.5% (371/373), notices.ts 100.0% (11/11), workspaces.ts 100.0% (20/20), App.tsx 100.0% (2/2), Automations.tsx 100.0% (69/69), OwnTaskDialog.tsx 100.0% (39/39), Line.tsx 99.1% (116/117); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

Cold work-reviewer, 2026-12-24: 6 findings, all fixed: four in the code and two in the tests, which did not hold what they said.
