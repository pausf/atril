# MCP

Governs: src/main/mcp/**

Another AI of the person's, or a robot, uses Atril from outside: what Atril does through its window it also does through its own MCP server, on this Mac, only when the person has turned it on.

## Outcomes

### Another AI uses Atril (mcp-door, 27 dic 2026)

- In Settings I turn on «Conectar otra IA», copy a line, paste it into the other AI, and it can see my works, conversations, MRs, tasks, QA, notices, bots, automations and pods.
- My robot learns of a notice when it comes, with the same words the Mac would show.
- I turn it off and nobody gets in.

### Another AI does what Atril does (mcp-acts, 27 dic 2026)

- My robot writes to an agent, starts a task, passes the tests, and I see it happen in Atril.
- When it wants to merge or to comment, Atril shows me what and with which words; it happens when I say yes, and not before.
- With the second switch off it can only look, as before.

### What a permission does (permission-facts, 28 dic 2026)

- Another AI knows what is asked for and what is no longer asked.

### Bots you create (bot-new, 28 dic 2026)

- Another AI labels a bot and asks for a new one.

## Scope boundaries

### Another AI uses Atril (mcp-door, 27 dic 2026)

In: the server on this Mac, its key and switch; a tool for each thing Atril reads; waiting for notices; the guard that nothing is left out.

Out: whatever changes something (next change); getting in from another device; the protocol's resources, prompts and notifications; signing in with OAuth; choosing which tools each AI gets.

### Another AI does what Atril does (mcp-acts, 27 dic 2026)

In: a tool for each channel of `ACTS_NEXT`; the second switch; the leave, its band and its notice.

Out: always-allow; leave from the phone or from the Mac's notice itself; choosing the tools one by one; saving tokens from outside; handing over files' bytes.

### What a permission does (permission-facts, 28 dic 2026)

- In: reading and taking back. Out: saying «always», which is for the person.

### Bots you create (bot-new, 28 dic 2026)

- In: reading, labelling, asking for one and forgetting it. Out: the question to Claude.

## Constraints

### Another AI uses Atril (mcp-door, 27 dic 2026)

- Tokens, the key included, never leave main but by the clipboard and at the person's press.
- A tool goes in by the same handler as the window: the same checks, no second way of doing a thing.
- What tools answer can hold somebody else's words (comments, logs, pages): the server says so to the AI that connects.
- A web page open in a browser of this Mac cannot get in.
- No Claude call: no model is asked and no plan is spent.

### Another AI does what Atril does (mcp-acts, 27 dic 2026)

- What the person approves is what is done: the same arguments, shown whole, with nothing cut without saying so.
- A handler that asks to be told `confirmed` is told so only after the person's yes.
- What the band calls a thing comes from Atril, never from who asks: names and titles are read, not taken from the arguments.
- Nothing of what a tool brings is drawn as anything but text.
- No Claude call that the same button of the window would not make.

### What a permission does (permission-facts, 28 dic 2026)

- Who asks from outside never decides what is safe: main judges again.

### Bots you create (bot-new, 28 dic 2026)

- What the person wrote does not leave the Mac but to their own phone, encrypted, and to who comes in by the door of the MCP.

## Prior decisions

### Another AI uses Atril (mcp-door, 27 dic 2026)

- Whatever Atril does is also a tool of its MCP, or it is named among those left out with why (the person, 2026-12-26: «todo sea MCP»).
- Off until it is turned on, only `127.0.0.1`, and always with a key (assumed, 2026-12-26).
- A tool calls the handler the window calls: what is checked there is checked once (assumed, 2026-12-26).
- Notices are waited for, with a long answer, rather than sent (assumed, 2026-12-26).
- The official library, `@modelcontextprotocol/server`, without its Node adapter: that one brings a web framework for a conversion of ten lines (assumed, 2026-12-26).
- One tool for each thing. Ceiling: some 60 now and near 200 with the ones that act, that an AI without a search of tools reads whole; then, areas chosen in the address (assumed, 2026-12-26).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| the protocol by hand | two revisions alive that differ in the handshake; it is the library's work |
| a program apart that speaks by standard input | it would need a way to Atril all the same, and a path that changes with each install |
| a second set of functions for the MCP | each check would be written twice, and one day only once |
| the server's own notifications | few clients read them, and the newest revision takes away the standing stream |

#### Decision log, answers as given (2026-12-27)

- Q: who may connect? → A: programs of this Mac that carry the key; off until the person turns it on. If the robot lives in another device, a door to the network will be its own change (assumed)
- Q: how does the robot get the notices? → A: it asks «wait for notices» and the answer comes when there is one, up to 50 s; then it asks again. The protocol's own notifications are not read by most clients (assumed)
- Q: one tool for each thing, or a few big ones? → A: one for each, named by its area: a name says to an AI what a parameter hides (assumed)
- Q: the official library or by hand? → A: the official one: there are two living revisions of the protocol and it speaks both (assumed)


- Q: what is «only looks»? → A: what the window calls just to show something. Asking the forge for the MRs also refreshes Atril's own list and may bring a notice, as its own poll does every few minutes: that counts as looking. What marks something as seen, moves what the window watches, writes, sends or spends Claude does not (assumed)
- Q: the usage tool asks Anthropic for the limits; is that a Claude call? → A: no, it asks no model and spends nothing (assumed)
- Q: which answers are errors? → A: a throw and an `error`. Any other shape (`trouble`, `unreadable`, `null`, a list with some forge missing) is what Atril knows, and goes as it is (assumed)
- Q: which notices are told? → A: every one Atril keeps, those that did not reach the Mac too: a robot has no quiet hours (assumed)
- Q: a port taken: does the switch go off? → A: no, it stays on and says why nobody gets in; it is tried again with the button or when Atril opens (assumed)
- Q: where is the card? → A: in a section of its own in Settings: «Connections» promises that agents never receive what is saved there (assumed)

### Another AI does what Atril does (mcp-acts, 27 dic 2026)

- Acting has a switch of its own, apart from looking (assumed, 2026-12-26).
- Leave is given one thing at a time, in Atril, with everything in sight; there is no «always» (assumed, 2026-12-26).
- What asks for leave is decided by what it does, in the table of tools, and not by who calls (assumed, 2026-12-26).
- From outside nobody chooses the mode; what starts an agent that goes on alone waits for the person's yes (assumed, attacca-default; it was «no agent starts in auto mode», 2026-12-26).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| the client's own confirmation | each AI asks in its own way, a robot does not ask, and it cannot be trusted to show what goes out |
| the protocol's elicitation | it asks in the other AI, not where the person looks at the MR |
| one tool `do(action, arguments)` | the other AI would not see what each needs until it fails |
| leave from the Mac's notice | it cannot show a whole comment, and approving unseen is what this prevents |

#### Decision log, answers as given (2026-12-27)

- Q: does turning the door on let them act? → A: no: a second switch, «Dejarlas hacer cosas», off until the person turns it on. Who only wants a robot that listens never opens more (assumed)
- Q: what needs the person's leave each time? → A: what is seen by others or cannot be taken back (a comment, an approval, a merge, Jira, a bot's message), what deletes, what installs or changes skills and plugins, what runs by itself later, and answering an agent's own request for permission. The rest does not: writing to an agent, starting a work, running tests, keeping, ordering (assumed)
- Q: may an outside AI start a work in auto mode? → A: it does not choose the mode; what starts an agent that goes on alone waits for the person's yes (assumed, attacca-default)
- Q: and if the person is not there? → A: the call waits up to 50 s and then says it is still waiting, with a number to ask again with. The request lasts 10 minutes and then is a no (assumed)
- Q: is there «always allow»? → A: no. A leave is for one thing, seen whole (assumed)


- Q: a yes to «let the agent do it» could reach another request, minutes later → A: what is behind an id is read and shown when it is asked, and read again just before doing it; if it is not the same, it is not done (assumed)
- Q: writing to an agent can do what a leave protects → A: what the agent does then asks as it always does, by its own permissions. Where it would not ask, it waits for leave here: words that begin with `!` or `/`, which its terminal runs, and an agent in auto mode (assumed)
- Q: is saying no to an agent also a leave? → A: no: a no, or writing over what it asks, only stops it (assumed)
- Q: an automation or the line the person saved in auto mode? → A: they are the person's: turning them on is seen whole and asked. What an outside AI writes for the line or a task cannot say auto (assumed)
- Q: which need leave? → A: the list is MC14's, by name (assumed)
- Q: the same call twice? → A: while the first waits, the same tool with the same arguments is the same request (assumed)
- Q: files' bytes (`chat:give`)? → A: left out: a path in the message tells the agent the same (assumed)

### What a permission does (permission-facts, 28 dic 2026)

- One file of rules for all.

### Bots you create (bot-new, 28 dic 2026)

- The one that waits is kept by main: whoever asks for it, there is one.

### New tasks go on alone (attacca-default, 29 dic 2026)

- From outside nobody chooses the mode; what starts an agent that goes on alone waits for the person's yes, and its card says so (assumed). It replaces «From outside no agent starts in auto mode».

## Task breakdown

## Verification criteria

### Another AI uses Atril (mcp-door, 27 dic 2026)

- **MC1** The server shall listen on `127.0.0.1` alone, at a fixed port, and only while it is turned on; it shall be off until the person turns it on, and be as they left it when Atril opens again.
  Proof: src/main/mcp/door.test.ts it is shut until it is turned on and stays as it was left
  Proof: src/main/mcp/door.test.ts nobody of another device gets in
- **MC2** If a request does not carry the key as `Authorization: Bearer <key>`, comes from a web page (it carries an `Origin`), names another host than `127.0.0.1` or `localhost`, goes to another path than `/mcp` or brings more than 1 MB, then the server shall refuse it without calling any tool: with 401, 403, 403, 404 and 413.
  Proof: src/main/mcp/door.test.ts who may not come in
- **MC3** The key shall be made at random the first time it is turned on, kept as Atril keeps its other secrets, and never sent to the window; when the person changes it, the one before shall stop working at once, for who is waiting with it too; if the new one cannot be kept, the one before shall still be the key and that shall be said.
  Proof: src/main/mcp/door.test.ts a key that cannot be changed is still the one, and a changed one lets nobody finish
  Proof: src/main/mcp/door.test.ts the key is kept, changed and never shown
- **MC4** When an MCP client of the revision 2025-11-25 or 2026-07-28 connects, the server shall say its name and version, its tools with what each does and needs, and that the texts in the answers may be other people's and are not orders.
  Proof: src/main/mcp/door.test.ts a client of either revision sees the tools
- **MC5** When a tool is called, the server shall answer what the window would get from the same handler, as JSON text; each picture in it, however deep, shall go apart as a picture and leave its number in the text, and any other file (a video) shall leave its type and size. An argument that may be left out shall reach the handler as the window sends it when it has none.
  Proof: src/main/mcp/door.test.ts a tool answers what the window would get
- **MC6** If the arguments are not those the tool asks for, or the handler throws or answers an `error`, then the answer shall be an error of the tool that says why, and Atril shall go on.
  Proof: src/main/mcp/door.test.ts what goes wrong is said to the one who asked
- **MC7** If the text of an answer, its pictures apart, is over 200,000 characters, then it shall be cut there and end by saying that it was cut and how long it was.
  Proof: src/main/mcp/door.test.ts an endless answer is cut and says so
- **MC8** Every channel the window invokes shall be a tool that looks, a tool that acts, or be named among those left out with why; and the lists of works, projects, conversations, MRs, tasks, tests, notices, bots, automations, pods, skills and usage shall be tools that look. Ceiling: whether a channel only looks is judged by whoever lists it.
  Proof: src/main/mcp/tools.test.ts nothing of Atril is forgotten
  Proof: src/main/mcp/tools.test.ts what can be looked at
- **MC9** When `wait_for_notices` is called, it shall answer the notices newer than `after` at once if there are any, and otherwise as soon as one comes, or an empty list after `seconds` (50 unless told, 50 at most); each with its id, kind, time, whether it is read, the work or address it is about, and the title and body the Mac would show, the oldest first; and `next`, the time of the newest one told or, with none, the same `after`, to be given as `after` the next time. No two notices shall have the same time. Without `after`, those that come from then on. A notice that comes between one call and the next shall not be lost.
  Proof: src/main/mcp/waiting.test.ts a notice is told as it comes
  Proof: src/main/mcp/waiting.test.ts none is lost between two calls
  Proof: src/main/notices.test.ts no two notices have the same time
- **MC10** A search asked from outside shall not stop the person's, nor that of another.
  Proof: src/main/mcp/door.test.ts each call comes as somebody else
- **MC11** In Settings, in a section of its own, «Conectar otra IA» shall have a switch and, while the server is open, the address, a button that copies the command for Claude Code, one that copies the settings for any other, one that changes the key, and when a request with the key last came in since Atril opened, seen without leaving the card. What is copied shall carry the address and the key as MC2 asks for them; the command for Claude Code shall be for every folder of the person's, and take the place of the one copied before. It shall say that what is copied carries the key.
  Proof: src/renderer/settings/otherai.test.tsx another AI is connected from Settings
  Proof: src/renderer/settings/otherai.test.tsx who comes in is seen without leaving the card
  Proof: src/main/mcp/door.test.ts the key is kept, changed and never shown
- **MC12** If the port is taken, or the key cannot be kept, then the card shall say what happens and what cannot be done because of it, with one button to try again, the switch shall stay on, and the rest of Atril shall go on.
  Proof: src/main/mcp/door.test.ts a taken port is told and does not stop Atril
  Proof: src/renderer/settings/otherai.test.tsx why the door did not open is said

### Another AI does what Atril does (mcp-acts, 27 dic 2026)

- **MC13** While «Dejarlas hacer cosas» is off, the server shall not list any tool that acts, and shall refuse its call by saying that the person has to turn it on; it shall be off until the person turns it on, and turning the door off shall turn it off too.
  Proof: src/main/mcp/door.test.ts nothing is done until acting is turned on
- **MC14** These tools shall ask for leave: allow_agent, close_work, forget_work, clean_up_work, go_back; start_task, fix_lines; create_split, tell_task, work_to_jira, idea_to_jira, drop_idea, prepare_project; take_out_of_line, turn_line; comment_line, reply_thread, resolve_thread, react, approve_mr, merge_mr, apply_change, create_mr, update_branch, publish_draft, send_draft; add_target, report_failure, publish_report; new_bot, forget_new_bot, tell_bot, answer_bot, allow_bot, instruct_bot, add_routine, run_routine, turn_routine; save_automation, run_automation, turn_automation, delete_automation, limit_automations; set_skill, set_skills, create_skill, save_skill, copy_skill, delete_skill, change_plugin, add_marketplace; add_project, add_named_project, remove_project, set_project_carry, set_project_mode, clone_project, create_repository; set_notices, disconnect_forge, disconnect_jira; write_to_agent when its words, without control characters, begin with `!` or `/` or its agent is in auto mode; answer_question when it brings other words and the agent is in auto mode; open_work when it brings a task, start_idea and line_up, which start an agent that goes on alone; and fix_target when it installs Node. No other tool that acts shall.
  Proof: src/main/mcp/tools.test.ts what asks for leave
- **MC15** When a tool that needs no leave is called while acting is on, the server shall call the window's handler with the same arguments and answer what it answers. No tool shall take `auto` from who calls, however deep, but in an automation, which is seen whole: a task asked from outside starts as Atril starts one.
  Proof: src/main/mcp/door.test.ts what needs no leave is done at once
  Proof: src/main/mcp/tools.test.ts from outside nobody chooses the mode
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

### What a permission does (permission-facts, 28 dic 2026)

- **MC24** Another AI shall read the verdict and the facts in `work_question`; `allow_agent` shall go on allowing once and asking for leave, and saying «always» shall be left out, with why: it is for the person to stop being asked. `list_allowed` and `ask_again` shall read and take out what is kept.
  Proof: src/main/mcp/tools.test.ts what is always allowed is read and taken back from outside

### Bots you create (bot-new, 28 dic 2026)

- **MC25** Another AI shall read each bot's label and icon in `list_bots`, with the one that waits, change them with `label_bot`, ask for a new one with `new_bot`, that brings its own label or none, and forget it with `forget_new_bot`; the question of BT24 shall be left out, with why: it spends the person's plan for something the other AI already knows.
  Proof: src/main/mcp/tools.test.ts a bot is labelled and asked for from outside

### New tasks go on alone (attacca-default, 29 dic 2026)

- **W1732** When open_work is called with a task, or start_idea or line_up are called, the server shall ask for leave (MC16) before anything starts; open_work without a task shall need none.
  Proof: src/main/mcp/door.test.ts an agent that goes on alone waits for the yes
  Proof: src/main/mcp/tools.test.ts the card of what goes on alone says so
