# mcp-acts

Tracker: none
Queued: 2026-12-26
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

- **MC13** While «Dejarlas hacer cosas» is off, the server shall not list any tool that changes something, and shall refuse its call by saying that the person has to turn it on; it shall be off until the person turns it on, and turning the door off shall turn it off too.
  Proof: src/main/mcp/door.test.ts nothing is done until acting is turned on
- **MC14** Every channel the window invokes shall be a tool that looks, a tool that acts, or be named among those left out with why; and every tool that publishes, deletes, installs, runs by itself later or answers a request for permission shall ask for leave. Ceiling: the list of those is written by hand in the test.
  Proof: src/main/mcp/tools.test.ts nothing of Atril is forgotten
  Proof: src/main/mcp/tools.test.ts what asks for leave
- **MC15** When a tool that needs no leave is called while acting is on, the server shall call the window's handler with the same arguments and answer what it answers; no agent shall start in auto mode.
  Proof: src/main/mcp/door.test.ts what needs no leave is done at once
- **MC16** When a tool that needs leave is called, nothing shall be done until the person says yes in Atril; then it shall be done once, with the arguments shown, and its answer given to the one who asked.
  Proof: src/main/mcp/leave.test.ts it is done after the yes and only once
- **MC17** If the person says no, or 10 minutes go by, or the door or acting is turned off, or Atril closes, then it shall not be done, and the one who asked shall be told which of them it was, Atril closed apart.
  Proof: src/main/mcp/leave.test.ts without a yes nothing is done
- **MC18** If the person has not answered 50 s after the call, then the tool shall answer that it is still waiting, with an `asked` number; `wait_for_leave` with that number shall wait again in the same way and give the answer of what was done. An answer shall be kept for 10 minutes after it is given.
  Proof: src/main/mcp/leave.test.ts the one who asked can come back for the answer
- **MC19** When something waits for leave, Atril shall show over any screen a band that says what another AI wants to do, with every argument whole, a button that lets it be done and one that does not; with several, one at a time and how many more. It shall also give a notice «Otra IA pide permiso».
  Proof: src/renderer/mcp/leave.test.tsx what another AI wants is seen whole and answered
  Proof: src/main/mcp/leave.test.ts the person is told
- **MC20** If more than 20 requests are waiting, then a new one shall be refused at once.
  Proof: src/main/mcp/leave.test.ts it cannot be flooded
- **MC21** In Settings, under «Dejarlas entrar» and while it is on, there shall be «Dejarlas hacer cosas», saying that what is published or deleted is still asked.
  Proof: src/renderer/settings/otherai.test.tsx acting is allowed apart

## Approach

### Summary

The table of tools gains those that act, some with a title that makes them ask; a small register keeps what waits for the person, and a band answers it.

### Technical context

Touched: `src/main/mcp/{tools,door}.ts`, `src/renderer/settings/OtherAi.tsx`, the preload, its types and mock, `App.tsx`, `notices.ts` and `notify.ts` (a kind of its own), Spanish texts, styles, the user map. New: `src/main/mcp/leave.ts`, `src/renderer/mcp/Leave.tsx`. No dependency.

### The approach

- `Tool` gains `does?: true` and `leave?: string`: the title the band shows, an English key that `t()` translates in the window. An argument may be `fixed`: it is not in the schema and goes always as it says (`confirmed: true`, `auto: false`).
- `createLeave({ changed, tell })`: `ask(title, args, run)` gives a number and keeps `{ title, args, run }`; `answer(id, yes)` runs it once or drops it; `wait(id, signal)` gives the result, a no, or `{ asked }` after 50 s. One timer for each. `shut()` refuses all.
- The door, on a tool with `leave`, calls `leave.ask` and then `leave.wait`; without it, the handler.
- The acting switch lives beside `on` in `mcp.json`. The channels of leave and of the switch are left out of the tools: nobody gives leave to themselves.
- The band lists the arguments by name, as text, in a box that scrolls; its first focus is on «No», so an Enter given to something else approves nothing.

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
| the person approves a different thing from what is done | the arguments are kept when asked and the band reads those (MC16) |
| an Enter meant for the box approves | the focus is on «No» (MC19) |
| a robot asks in a loop | 20 at most (MC20), and turning acting off refuses all (MC17) |

### Validation and rollback

Red first: that nothing runs before the yes, and that it runs once with two answers. In the app: a client that asks to comment, a no, a yes, and the switch turned off with one waiting. Rollback: one revert; `acts` in `mcp.json` is ignored.

### Complexity deliberately kept

The leave is kept in main, not in the window: closing the window must not lose what waits, nor say yes.

## Checklist

- [ ] acting has its switch, and does what needs no leave · Closes: MC13, MC14, MC15, MC21
- [ ] the leave: what goes out waits for the person · waits on box 1 · Closes: MC16, MC17, MC18, MC19, MC20
