# An agent that stops because Claude fails is not working

Tracker: none
Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> Ok sigue mejorando sin parar!

## Reading

Found while building `chat-events`: when the plan runs out, the session expires or Claude's server fails, Claude Code ends the turn with `StopFailure` instead of `Stop`. Atril does not listen to it, so the sidebar goes on saying «Trabajando» for hours and no notice arrives.

## Decision log

### Session 2026-12-27
- Q: which state? → A: «needs you», with why; `stopped` is for a process that is gone (assumed)
- Q: a notice names the work by its branch and the sidebar by its title → A: by its title everywhere, then its Jira key, then its branch (assumed)
- Q: does Automático go on by itself? → A: no: it would fail again and Claude Code has already retried. Going on when the plan refills is its own change (assumed)
- Q: in the chat there is a card already → A: the one over the message box is not drawn there (assumed)

## Outcomes

A work whose agent stopped because Claude failed asks for the person in the sidebar, in «Todos», on the board and in the notices, and says why: the limit, the session, or the error.

## Scope boundaries

- In: the hook, the state, its words, its card.
- Out: going on by itself when the plan refills.

## Constraints

- Claude Code ignores what a `StopFailure` hook prints: it only tells.
- `error` is one of a list that can grow: what is not known is «failed».

## Prior decisions

- A failed turn is a `turn-end` with a `why`, so all that treats an end of turn goes on working (assumed).
- The error's own words go in the text, cut as every line of the activity; they are Claude Code's and are not translated.

## Task breakdown

- The hook tells it, the window says it.

## Verification criteria

- **W1684** When Claude Code reports `StopFailure`, the hook shall write `needs-you` with `kind: turn-end`, a line in the activity, and `why`: `limit` for `error` `rate_limit`, `login` for `authentication_failed`, `failed` for any other; for `failed` the text carries `last_assistant_message` when there is one, cut as every line of the activity. It prints nothing, and counts neither as a stop that repeats itself nor as a failed command.
  Proof: src/main/agent-hook-stop.test.ts an agent that Claude fails stops working
- **W1685** While a wait has one of W1684's `why`, main shall give it before any other of W293, shall not read it as `working` for its subagents (W199), and Automático shall not answer it.
  Proof: src/main/status-answers.test.ts a turn that Claude failed is a wait, its subagents or not
  Proof: src/main/status-lifecycle.test.ts automatic does not insist when Claude fails
- **W1686** The card of such a wait shall head with W1684's text in the person's language, with «Iniciar sesión» for `login`, which opens the Terminal, and says why when it does not open, and «Sigue» for the others; in a row of the sidebar it says it in one short line.
  Proof: src/renderer/components/agentcard.test.tsx a card says that Claude failed and what to do
- **W1687** While the chat is in view, Atril shall not draw that card over the message box: the conversation says it (W1677).
  Proof: src/renderer/chat/events.test.tsx the chat alone says that Claude failed

- **W1688** While a state holds one of W1684's `why`, only the person's prompt, a permission, or an event of the agent itself other than a `Notification` shall take it out: a subagent's tools and any other `Notification` shall leave it as it was. When the reason changes within the same wait, main shall notify again. The notice of a failed turn, in Atril, in the summary on return and on the Mac, shall say that the work has stopped and why, never that it asks. Ceiling: a test per place.
  Proof: src/main/agent-hook-stop.test.ts an agent that Claude fails stops working
  Proof: src/main/status-answers.test.ts a turn that Claude failed is a wait, its subagents or not
  Proof: src/main/notify.test.ts every type is titled by what it is about
  Proof: src/renderer/notices/notices.test.ts a notice that Claude failed asks nothing
  Proof: src/renderer/notices/back.test.tsx each work and MR has one row, by how it is now
  Proof: src/preload/activity-i18n.test.ts why Claude stopped it is said in english

## Approach

### Summary

One more event in the list of hooks, three words in the state file, and the card reads them.

### Technical context

`resources/claude-hook.mjs`, `resources/summarise.mjs`, `src/main/agent.ts`, `src/main/status.ts`, `AgentCard.tsx`, `Workspace.tsx`. Tests run the real hook with the harness.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Read the failure from the transcript in main | a second source for the state, and a file read each two seconds |
| A new state | every screen that knows six would have to know seven |

### Risks

| Risk | What catches it |
|---|---|
| A Claude Code that does not know the event | it never fires it, and all is as today |

### Validation and rollback

The hook's harness runs the real file. One revert; a state already written reads as an end of turn.

### Complexity deliberately kept

None.

## Review findings

A cold reviewer ran the proofs, all green, and found six things; opening the app showed two more. All fixed.

- blocks · always · sticks: the Mac's notice said «te pregunta · Claude te necesita» and not why → it says that it stopped and why (W1688).
- should-fix · sometimes · sticks: a subagent that went on put the work back to «Trabajando» → only the agent itself does (W1688).
- should-fix · sometimes · sticks: the line of the night would open task after task with the session expired → it stops (AU20).
- should-fix · rare · sticks: failing for another reason within the same wait was not told → it is (W1688).
- nit · rare · sticks: a notice of Claude Code that asks nothing wiped the reason → it stays.
- nit · always · sticks: no test had the English of the new lines → it has.
- seen in the app: in the sidebar the line was cut before what mattered, and Avisos said «te pregunta» → a short line, and «se ha parado».

## Checklist

- [x] the hook tells it and the window says it · Closes: W1684, W1685, W1686, W1687, W1688, AU20, V3, PH68
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-start.ts 100.0% (5/5), line.ts 100.0% (39/39), notices.ts 100.0% (6/6), notify.ts 100.0% (5/5), status.ts 96.7% (59/61), activity-i18n.ts 100.0% (29/29), notice-words.ts 100.0% (7/7), AgentCard.tsx 100.0% (58/58), AgentsOverview.tsx 100.0% (6/6), Workspace.tsx 100.0% (1/1), turnWords.ts 100.0% (17/17), Back.tsx 100.0% (13/13), Answer.tsx 100.0% (9/9); survivors justified in the allowlist
