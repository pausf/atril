# mcp-acts

Tracker: none
Targets: mcp
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> Y recuerda que todo sea MCP

> Y haz todo que sea un mcp

## Reading

The second of two. `mcp-door` lets another AI look; this one lets it do what the window does. What leaves Atril, deletes, installs or gives leave to somebody is asked to the person first, in Atril, with the very words that would go out.

## Decision log

### Session 2026-12-26

- Q: does turning the door on let them act? → A: no: a second switch, «Dejarlas hacer cosas», off until the person turns it on. Who only wants a robot that listens never opens more (assumed)
- Q: what needs the person's leave each time? → A: what is seen by others or cannot be taken back (a comment, an approval, a merge, Jira, a bot's message), what deletes, what installs or changes skills and plugins, what runs by itself later, and answering an agent's own request for permission. The rest does not: writing to an agent, starting a work, running tests, keeping, ordering (assumed)
- Q: may an outside AI start a work in auto mode? → A: no, that choice is not offered: the agent it starts asks the person as any other (assumed)
- Q: and if the person is not there? → A: the call waits up to 50 s and then says it is still waiting, with a number to ask again with. The request lasts 10 minutes and then is a no (assumed)
- Q: is there «always allow»? → A: no. A leave is for one thing, seen whole (assumed)

### Session 2026-12-26, after the cold read

- Q: a yes to «let the agent do it» could reach another request, minutes later → A: what is behind an id is read and shown when it is asked, and read again just before doing it; if it is not the same, it is not done (assumed)
- Q: writing to an agent can do what a leave protects → A: what the agent does then asks as it always does, by its own permissions. Where it would not ask, it waits for leave here: words that begin with `!` or `/`, which its terminal runs, and an agent in auto mode (assumed)
- Q: is saying no to an agent also a leave? → A: no: a no, or writing over what it asks, only stops it (assumed)
- Q: an automation or the line the person saved in auto mode? → A: they are the person's: turning them on is seen whole and asked. What an outside AI writes for the line or a task cannot say auto (assumed)
- Q: which need leave? → A: the list is MC14's, by name (assumed)
- Q: the same call twice? → A: while the first waits, the same tool with the same arguments is the same request (assumed)
- Q: files' bytes (`chat:give`)? → A: left out: a path in the message tells the agent the same (assumed)

## Outcomes

- My robot writes to an agent, starts a task, passes the tests, and I see it happen in Atril.
- When it wants to merge or to comment, Atril shows me what and with which words; it happens when I say yes, and not before.
- With the second switch off it can only look, as before.

## Scope boundaries

In: a tool for each channel of `ACTS_NEXT`; the second switch; the leave, its band and its notice.

Out: always-allow; leave from the phone or from the Mac's notice itself; choosing the tools one by one; saving tokens from outside; handing over files' bytes.

## Constraints

- What the person approves is what is done: the same arguments, shown whole, with nothing cut without saying so.
- A handler that asks to be told `confirmed` is told so only after the person's yes.
- What the band calls a thing comes from Atril, never from who asks: names and titles are read, not taken from the arguments.
- Nothing of what a tool brings is drawn as anything but text.
- No Claude call that the same button of the window would not make.

## Prior decisions

- Acting has a switch of its own, apart from looking (assumed, 2026-12-26).
- Leave is given one thing at a time, in Atril, with everything in sight; there is no «always» (assumed, 2026-12-26).
- What asks for leave is decided by what it does, in the table of tools, and not by who calls (assumed, 2026-12-26).
- From outside no agent starts in auto mode (assumed, 2026-12-26).

## Task breakdown

- acting, with its switch: the tools that need no leave
- the leave: asked, given, refused, forgotten; the tools that need it

## Verification criteria

- **MC8** (amended by mcp-acts) Every channel the window invokes shall be a tool that looks, a tool that acts, or be named among those left out with why; and the lists of works, projects, conversations, MRs, tasks, tests, notices, bots, automations, pods, skills and usage shall be tools that look. Ceiling: whether a channel only looks is judged by whoever lists it.
  Proof: src/main/mcp/tools.test.ts nothing of Atril is forgotten
  Proof: src/main/mcp/tools.test.ts what can be looked at
- **MC13** While «Dejarlas hacer cosas» is off, the server shall not list any tool that acts, and shall refuse its call by saying that the person has to turn it on; it shall be off until the person turns it on, and turning the door off shall turn it off too.
  Proof: src/main/mcp/door.test.ts nothing is done until acting is turned on
- **MC14** These tools shall ask for leave: allow_agent, close_work, forget_work, clean_up_work, go_back; start_task, fix_lines; create_split, tell_task, work_to_jira, idea_to_jira, drop_idea, prepare_project; take_out_of_line, turn_line; comment_line, reply_thread, resolve_thread, react, approve_mr, merge_mr, apply_change, create_mr, update_branch, publish_draft, send_draft; add_target, report_failure, publish_report; tell_bot, answer_bot, allow_bot, instruct_bot, add_routine, run_routine, turn_routine; save_automation, run_automation, turn_automation, delete_automation, limit_automations; set_skill, set_skills, create_skill, save_skill, copy_skill, delete_skill, change_plugin, add_marketplace; add_project, add_named_project, remove_project, set_project_carry, set_project_mode, clone_project, create_repository; set_notices, disconnect_forge, disconnect_jira; write_to_agent when its words, without control characters, begin with `!` or `/` or its agent is in auto mode; answer_question when it brings other words and the agent is in auto mode; and fix_target when it installs Node. No other tool that acts shall.
  Proof: src/main/mcp/tools.test.ts what asks for leave
- **MC15** When a tool that needs no leave is called while acting is on, the server shall call the window's handler with the same arguments and answer what it answers. No tool shall take `auto` from who calls, however deep, but in an automation, which is seen whole.
  Proof: src/main/mcp/door.test.ts what needs no leave is done at once
  Proof: src/main/mcp/tools.test.ts nobody starts an agent in auto mode from outside
- **MC16** When a tool that needs leave is called, nothing shall be done until the person says yes in Atril; then it shall be done once, with the arguments shown, and its answer given to the one who asked. While it waits, the same call again shall be the same request.
  Proof: src/main/mcp/leave.test.ts it is done after the yes and only once
- **MC22** Where the arguments only name a thing (an agent's request, an MR to approve or merge, a thread or a comment of it, a draft, a bot, its request or its routine, an automation, a change, a report, the line, a work), the thing itself shall be read and shown with the request; if it is not there, the call shall fail at once; and if on the yes it is not the same any more, it shall not be done and both shall be told that it changed.
  Proof: src/main/mcp/leave.test.ts what changed since it was seen is not done
  Proof: src/main/mcp/tools.test.ts what is behind each name is shown
- **MC17** If the person says no, or 10 minutes go by, or acting is turned off, then it shall not be done and the one who asked shall be told which of them it was; if the key is changed, the door is turned off or Atril closes, it shall not be done.
  Proof: src/main/mcp/leave.test.ts without a yes nothing is done
  Proof: src/main/mcp/door.test.ts who is put out leaves nothing waiting
- **MC18** If a tool that acts has not ended 50 s after the call, then it shall answer whether it waits for the person or is being done, with an `asked` number; `wait_for_leave` with that number shall wait again in the same way and give the answer. It shall be kept for 10 minutes after it is given, and be given with acting off too.
  Proof: src/main/mcp/leave.test.ts the one who asked can come back for the answer
- **MC19** When something waits for leave, Atril shall show over any screen, also in a window opened later, a band that says what another AI wants to do, with every argument, also an empty one, and what is behind them whole, as text; of a permission that is not a command, that Atril knows no more of it; a button that lets it be done and one that does not; one at a time and how many more. It shall take no focus, and its buttons shall not answer for the first 700 ms of each request. If what was let be done fails, the band shall say it with why until it is dismissed. It shall also give a notice «Otra IA pide permiso», that goes to the Mac unless the person changes it.
  Proof: src/renderer/mcp/leave.test.tsx what another AI wants is seen whole and answered
  Proof: src/renderer/mcp/leave.test.tsx a press meant for one does not answer the next
  Proof: src/main/mcp/leave.test.ts the person is told
- **MC20** If more than 20 requests are waiting, then a new one shall be refused at once.
  Proof: src/main/mcp/leave.test.ts it cannot be flooded
- **MC21** In Settings, under «Dejarlas entrar» and while it is on, there shall be «Dejarlas hacer cosas», saying that what is published or deleted is still asked.
  Proof: src/renderer/settings/otherai.test.tsx acting is allowed apart

- **MC23** While an agent waits for a permission or an answer, nothing another AI says through a tool that needs no leave shall choose for the person: to go on shall be refused, what `fix_checks`, `fix_thread` and `fix_lines` send shall go as W1572 says, and a test asked again shall be refused while the tests' agent shows a prompt.
  Proof: src/main/status-free-text.test.ts nothing Atril types chooses for the person
  Proof: src/main/qa-live.test.ts nothing else talks to the agent while the person has the screen

## Approach

### Summary

The table of tools gains those that act, some with a title that makes them ask; a small register keeps what waits for the person, and a band answers it.

### Technical context

Touched: `src/main/mcp/{tools,door}.ts`, `src/renderer/settings/OtherAi.tsx`, the preload, its types and mock, `App.tsx`, `notices.ts` and `notify.ts` (a kind of its own), Spanish texts, styles, the user map. New: `src/main/mcp/leave.ts`, `src/renderer/mcp/Leave.tsx`. No dependency.

### The approach

- `LOOKS` and `ACTS` are two lists. An act gains `leave?: string`, the title the band shows, an English key that `t()` translates in the window; `when?(args, seen)`, for the one that only sometimes needs it; and `sees?: { channel, args, pick }`, the looking handler that tells what is behind the arguments. An argument with `is` is not in the schema and goes always as it says (`confirmed: true`, `auto: false`), or as what was seen says (a routine's name). Inside an object, the schema names each field and lets no other in.
- `createLeave({ changed, tell })`: `ask({ title, args, seen, look, run })` gives a number; `answer(id, yes)` looks again, compares and runs it once, or drops it; `begin(run)` is for what needs none; `wait(id)` gives how it ended, or how it stands after 50 s. One timer for each. `shut()` refuses all.
- The window asks for the list on opening and hears each change (`atril:leave:list`, `:answer`, `atril:leave:changed`); the switch is `atril:mcp:acts`. All of them are left out of the tools.
- The acting switch lives beside `on` in `mcp.json`. Nobody gives leave to themselves.
- The band lists the arguments by name, as text, in a box that scrolls. It takes no focus: who is writing goes on writing, and their Enter answers nothing.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| the client's own confirmation | each AI asks in its own way, a robot does not ask, and it cannot be trusted to show what goes out |
| the protocol's elicitation | it asks in the other AI, not where the person looks at the MR |
| one tool `do(action, arguments)` | the other AI would not see what each needs until it fails |
| leave from the Mac's notice | it cannot show a whole comment, and approving unseen is what this prevents |

### Risks

| Risk | What catches it |
|---|---|
| somebody's comment convinces the outside AI to act | what goes out waits for the person with its words in sight (MC16, MC19) |
| the person approves a different thing from what is done | the arguments are kept when asked, and what is behind them is compared on the yes (MC16, MC22) |
| an agent told to do what a leave protects | its own permissions; where it has none, leave (MC14). Ceiling: an agent the person let do something always does it for anybody who writes to it |
| an Enter meant for the box approves | it takes no focus, and a press already on its way finds the buttons still (MC19) |
| a robot asks in a loop | 20 at most (MC20), and turning acting off refuses all (MC17) |

### Validation and rollback

Red first: that nothing runs before the yes, and that it runs once with two answers. In the app: a client that asks to comment, a no, a yes, and the switch turned off with one waiting. Rollback: one revert; `acts` in `mcp.json` is ignored.

### Complexity deliberately kept

The leave is kept in main, not in the window: closing the window must not lose what waits, nor say yes.

## Checklist

- [x] another AI does what Atril does, behind its own switch, and what goes out waits for the person · Closes: MC8, MC13, MC14, MC15, MC16, MC17, MC18, MC19, MC20, MC21, MC22, MC23
  Evidence: typecheck, lint, unit and slow tests, all green; the tests of src/main/mcp, src/renderer/mcp, settings and notices were seen red first · Mutation: door.ts 99.5% (209/210), leave.ts 100.0% (110/110), tools.ts 99.4% (180/181), notices.ts 96.4% (27/28), notify.ts 100.0% (9/9), qa-report.ts 100.0% (6/6), status.ts 100.0% (16/16), Leave.tsx 97.8% (134/137), Notices.tsx 100.0% (4/4), Notifications.tsx 100.0% (0/0), OtherAi.tsx 100.0% (7/7), notifyTypes.ts 100.0% (19/19); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

A cold reviewer ran the proofs, all green, and found eight things; three of its questions were holes of the contract. All fixed.

- blocks · sometimes · sticks: «go on», and what is sent about an MR, pressed Enter over a permission that was on screen: a yes nobody gave → refused, or written in its place (MC23, W1572). The hole was in Atril's own buttons too.
- blocks · rare · sticks: a control character before `!` passed the check and was taken away afterwards → the check looks at what will be typed.
- should-fix · sometimes · sticks: a command of several lines was shown on one, so what follows a `#` read as a comment; and the same tool asked again was the same request → the command keeps its lines (W198), and when it was asked is compared.
- should-fix · always · sticks: several requests did not say which work, bot or comment → all read and shown; an unknown one fails at once.
- should-fix · always · sticks: `move_in_line` with -3 moved the task later → only -1 and 1 go in.
- should-fix · rare · sticks: an empty list was not shown → «—».
- should-fix · sometimes · sticks: a suggested change did not say on which file → its comment is shown.
- should-fix · always · sticks: no mutation run → it is run before landing.
- questions: starting a task moves it in Jira, installing Node runs a command, and free words reach an agent in auto mode by two more tools → all three wait for leave (MC14).
