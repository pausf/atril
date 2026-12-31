Targets: automations
Durable decisions: the two in Prior decisions below

# Automations that are a script

> «En la automatizaciones van con IA pero debería priorizar que la IA escriba scripts sabes? Y que le vaya informado el script»

## Reading

Today a request opens an agent every time it runs, and spends the plan every time. Instead Claude writes a script once; the script runs by itself, free, and tells what it finds. Only then, and only if the person wants, does Claude look.

## Decision log

### Session 2026-12-30
- Q: who writes the script? → A: «que la IA escriba scripts»; the person can edit it (assumed)
- Q: does it run without being seen? → A: no: the person reads it and approves it, and a changed one is approved again (assumed; if wrong, a text of a model would run on their Mac unread)
- Q: how does it tell? → A: with what it prints: a line is a finding, no line is that all is well, an exit other than 0 is that it failed (assumed)
- Q: what happens when it finds something? → A: a notice, and if chosen a Claude that starts from those lines, once per news (assumed)
- Q: what is offered first? → A: «debería priorizar» the script: writing one's own begins by it, and the request to an agent is the second choice

## Outcomes

- I write what I want watched in my words; Claude writes the script once; I read it, try it and approve it.
- From then on it runs at its time without spending my plan, and tells me only when there is news.
- If I want, Claude starts from what the script found, and not from nothing.

## Scope boundaries

In: a new kind of automation, writing it with Claude, approving, trying, running, what it hands to Claude or a bot, MCP. Out: running with Atril closed; a sandbox beyond what is said in Constraints; sharing scripts; turning the requests one already has into scripts.

## Constraints

- A script is a model's text that runs with the person's rights. Only the person's approval in Atril's window lets it run, and it is tied to the exact text.
- It gets no token of Atril: those live only in main.
- Claude writes only when it is asked: one call for each press.
- AU1's closed list of kinds gains `script`, new ones off; its text and AU8's, AU17's and AU21's are amended when each box is built, whole, with what AU38, AU44 and AU45 say.

## Prior decisions

- An automation of the person's own is a script first and an agent second: what can be checked without a model costs nothing.
- The approval is of the text and not of the automation: a script edited, by whoever it is, does not run until it is approved again.

## Task breakdown

- a script kept, approved and run at its time
- Claude writes it from what one asks
- what it finds wakes Claude

## Verification criteria

- **AU38** An automation of kind `script` shall have a project, when it runs as AU1 says, what was asked in words, 1 to 2000 characters, and its script, a text for `/bin/bash` of 1 to 20,000 characters without NUL; a new one shall be kept off and with no approval, and whatever else is refused saying which field.
  Proof: src/main/automations.test.ts a script is kept off and not approved
- **AU39** The approval shall be of a text, a project and what is done with a finding (AU46), and carry the three as the window showed them: if what is kept is not that, then main shall refuse it and the window shall show what is kept now. Main shall run a script, at its time, after its event or with «Run now», only if the three are still the approved ones. Changing any of them, or what was asked when a Claude is opened with it, shall take the approval away and turn it off; changing its name or its time shall not. One with no approval shall not be turned on, by the switch nor by MCP, saying why.
  Proof: src/main/automations.test.ts only the text approved runs
- **AU40** Only Atril's window shall approve, and only it shall try a text that is not kept. MCP shall be able to make, change, list and run an approved one; it shall be told whether it is approved and never be able to approve it, to try one nor to have Claude write one (AU43), and the three channels shall be among those left out, each with its reason. What MCP asks to make or change shall show the person the script whole when it asks for their leave.
  Proof: src/main/mcp/tools.test.ts another program cannot approve a script
- **AU41** A script shall run with `/bin/bash`, its text by a pipe of its own and nothing in its standard input, in its project's folder, with the login shell's PATH, HOME, the language, of an event `ATRIL_MR_URL` with its address, and nothing else of Atril's environment. When it ends, after 5 minutes, and when Atril closes, its whole group of processes shall be ended; one cut by the time shall be a `failed` run that says so.
  Proof: src/main/automations-script.test.ts a script runs apart and is cut on time
- **AU42** When it exits with 0, each line of its standard output that is not blank shall be a finding, the first 50 of 300 characters at most and then how many more, and none shall be that all is well; with another exit the run shall be `failed` with the last 5 lines of its error output. Colour codes shall be taken out, and where the shell names the pipe the script came by it shall say «Line {n}». News is told as AU7 says.
  Proof: src/main/automations-script.test.ts what it prints is what it found
- **AU43** When the person presses «Write it with Claude», main shall ask Claude once, with no tools, giving it what was asked, the names of the files at the root of the project and what AU41 and AU42 say, for a script that only reads; that it only reads is asked and not checked. An answer that `bash -n` refuses, empty or over AU38's limit is no script. If it fails, or what comes is no script, then it shall say why and leave the text there was; else it shall take its place, with «Undo» while the form is open.
  Proof: src/main/automations-write.test.ts Claude writes it once and with no tools
  Proof: src/main/automations-write.test.ts what is no script is not one
  Proof: src/renderer/automations/script.test.tsx Claude writes it, and it can be undone
- **AU44** The form shall go in order: what is to be watched, the script, when and what is done with a finding. The script shall be readable and editable, with «Try it now», which runs once the text in sight, keeps nothing and shows what it printed, and «Approve and turn on»; beside each it shall say that it runs on this Mac with the person's rights. «Save» shall keep it without approving. While it is tried the button shall say so, and what it printed shall be brought into sight. «Cancel» and Escape, with something changed, shall ask before discarding it; what was typed shall go along to the form of AU45. Until it is approved its row, in the place of «Off» (AU21), and its page shall say «Waits for your approval». AU17's button is not in this form.
  Proof: src/renderer/automations/script.test.tsx it is read, tried and approved in order
  Proof: src/renderer/automations/script.test.tsx what went wrong is beside the buttons, and a try says it is under way
  Proof: src/renderer/automations/script.test.tsx what is typed is not lost without asking
  Proof: src/renderer/automations/script.test.tsx once kept, the keyboard is on it
- **AU45** «Write my own» shall open the form of a script; the form of a request to an agent shall be one press away, and say that it spends the plan each time it runs. A script's page shall say «Free», or, by what is done with a finding, AU18's words of a bot or «Uses your plan when it finds something», and then AU10's limit.
  Proof: src/renderer/automations/script.test.tsx a script is the first choice
  Proof: src/renderer/automations/script.test.tsx kept without approving it waits, and says so
- **AU46** When a script finds something it shall do one of: only tell, wake a bot (AU18), or open a Claude in a work of its own on a branch as AU6 names it, always in the mode that asks before each command the person has not already allowed, whatever they start with and also after another model is chosen for it, whose first message has what was asked and the lines found, marked as output of a program and not as instructions. It shall not for the same findings as the last time it did; if AU6's limit, an open work of its own or an unknown week stops it, then the run shall stay `found`, say why in its lines, and do it the next time those are found.
  Proof: src/main/automations.test.ts what it finds opens a Claude once
  Proof: src/main/automations-start.test.ts what a script finds opens a Claude that asks before each command
  Proof: src/main/talk.test.ts one that asks before each command goes on asking
  Proof: src/renderer/automations/script.test.tsx what is done with what it finds is chosen once
- **AU47** If the last three runs of an approved script, those `skipped` apart and those cut by closing Atril apart, are `failed`, then the automation shall turn itself off, keep its approval, and leave a notice that says so and opens it, with «Fix it with Claude», which is AU43 with the script and its last error. Turning it on or approving shall begin the count again.
  Proof: src/main/automations.test.ts three failures in a row turn a script off
  Proof: src/renderer/automations/script.test.tsx Claude mends one that fails

- **AU1** (amended) When an automation is saved, main shall keep it in `automations.json` with an id, a name of 1 to 80 characters, its kind (`repo`, `stuck`, `disk`, `ask` or `script`), its project (required but for `stuck` and `disk`, which have none), when it runs, and, for `ask`, a text of 1 to 2000, and for `script` what AU38 says; a new `ask` or `script` off and the others on, but as AU27 says; and refuse anything else, saying which field. When it runs is one thing: every hour, Monday to Friday at an hour, one weekday at an hour, one of AU28's, or, but for `stuck` and `disk`, an event: an MR merged or an MR's CI turning red. A file it cannot parse shall be set aside with another name, which the screen says, and never written over. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts an automation is kept only when it is whole
- **AU8** (amended) The screen «Automatizaciones» shall list each automation as AU21 says and, for the one chosen, show its switch, its name, «Gratis», «Usa tu plan» or, of a script, what AU45 says, its time, its project and its runs, with the reason of one that did not start or could not finish; run it now, on or off, within AU6, but a script that waits for its approval, that offers to read and approve it in their place; edit it, and delete it after asking; and offer the templates (AU17), which open the same form filled in. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations.test.tsx an automation is made from a template and turned on
- **AU17** (amended) The screen shall offer its templates by what they are for, the free ones first: at least twelve in all, each with its name, a line on what it does and what it costs; and the form, but for a script's (AU44), shall have «Guardar y probar ahora», which keeps the automation and runs it once there and then as «Ejecutar ahora» would (AU6), and runs nothing when it is refused. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts one can be tried as it is kept
  Proof: src/renderer/automations/automations.test.tsx every template can be kept and tried
- **AU18** (amended) Where there are bots, the form of a check (`repo` or `stuck`) shall offer «Avisar a un bot», none to begin with, and that of a script the same bots among what is done with a finding (AU46), and, with one, what to ask it, 1 to 2000 characters, required; main shall keep both with the automation and refuse them in an `ask`. Naming a bot, changing it or what is asked shall leave the automation off, and its label shall be «Usa el plan de tu bot» instead of «Gratis»; one whose bot is gone shall go on checking and say so in the run that would have told it. Its run shall offer «Ver al bot», which opens the conversation. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts a bot is named with what it is asked
  Proof: src/renderer/automations/automations.test.tsx an automation names a bot
- **AU21** (amended) While «Automatizaciones» is on screen, the sidebar shall hold, in place of the projects, the tasks and the two buttons at its foot, a list with one row for each automation, in the order they are kept, each with its name, when it runs and, in words as well as with a mark, the state of its last run: something to look at, could not finish, did not start, running, all fine or its work is open; «Waits for your approval» for a script without it (AU44), «Off» for one that is off, whatever its last run, and «Not run yet» with none; the row of the one chosen marked as current. The bots (BT11) shall stay under it, the last thing there. ⌘L shall take the focus to this list and ⌘B hide it, as W1573 does elsewhere. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-list.test.tsx the sidebar is the person's automations

## Approach

### Summary
One more kind in `automations.ts`, whose check is running the person's approved text. All that follows a check (runs, news, notices, bots) stays as it is.

### Technical context
Electron main in TypeScript; `src/main/automations*.ts`, a new `automations-script.ts`; `src/renderer/automations/`; MCP in `src/main/mcp/tools.ts`; Claude asked without tools as `pods-why` and `bot-new` do.

### The approach
The approval is the SHA-256 of the text, the project and what is done with a finding, kept in `automations.json` as `approved`; the window sends the three it shows, and main hashes both and compares. `runScript(cwd, text)` answers `Findings` like the other checks. The draft that comes through MCP never carries `approved`: it is dropped when read, and the window has its own call for it.

### The alternatives it beat
| Considered | Why it lost |
|---|---|
| A command before the agent, that decides whether it starts | the person has to write it, and what it found is lost to the agent |
| Letting the agent write and turn on its own automations | a model's text would run unread |
| Scripts as files of the repo | they would run changed by a pull |

### Risks
| Risk | What catches it |
|---|---|
| A script does harm | it is read and approved, tied to its text; the prompt asks for one that only reads; AU39, AU40 |
| What it prints tries to order Claude about | AU46 marks it as output, and that work asks before each command, whatever the person starts with |
| Another program changes it between reading and approving | the approval carries what was shown, AU39 |
| It never ends | the limit and its group of processes, AU41 |
| It leaks a token | only PATH, HOME and language, AU41 |

### Validation and rollback
Tests with real `bash` in a temporary folder and a fake `claude`; a drive of the form. One revert: an older Atril must read an `automations.json` with a kind it does not know, which is checked before landing.

### Complexity deliberately kept
None.

## Checklist

- [x] a script written by hand is kept, approved, tried and run at its time, also through MCP · Closes: AU38, AU39, AU40, AU41, AU42, AU44, AU45
  Evidence: src/main/automations*.test.ts and src/renderer/automations green; driven in the app with a fake Claude, light and dark; two people tried it · Mutation: automations-script.ts 98.4% (120/122), automations-start.ts 100.0% (68/68), automations-write.ts 100.0% (88/88), automations.ts 100.0% (418/418), tools.ts 100.0% (15/15), AutomationDialog.tsx 98.7% (221/224), Automations.tsx 100.0% (82/82), when.ts 100.0% (7/7), agent.ts 100.0% (8/8), tune.ts 100.0% (1/1), workspaces.ts 100.0% (9/9), AutomationList.tsx 100.0% (5/5), ScriptFields.tsx 99.3% (143/144); survivors justified in the allowlist
- [x] Claude writes it, and fixes it when it fails · waits on box 1 · Closes: AU43, AU47
  Evidence: src/main/automations*.test.ts and src/renderer/automations green; driven in the app with a fake Claude, light and dark; two people tried it · Mutation: automations-script.ts 98.4% (120/122), automations-start.ts 100.0% (68/68), automations-write.ts 100.0% (88/88), automations.ts 100.0% (418/418), tools.ts 100.0% (15/15), AutomationDialog.tsx 98.7% (221/224), Automations.tsx 100.0% (82/82), when.ts 100.0% (7/7), agent.ts 100.0% (8/8), tune.ts 100.0% (1/1), workspaces.ts 100.0% (9/9), AutomationList.tsx 100.0% (5/5), ScriptFields.tsx 99.3% (143/144); survivors justified in the allowlist
- [x] what it finds wakes a bot or Claude · waits on box 1 · Closes: AU46
  Evidence: src/main/automations*.test.ts and src/renderer/automations green; driven in the app with a fake Claude, light and dark; two people tried it · Mutation: automations-script.ts 98.4% (120/122), automations-start.ts 100.0% (68/68), automations-write.ts 100.0% (88/88), automations.ts 100.0% (418/418), tools.ts 100.0% (15/15), AutomationDialog.tsx 98.7% (221/224), Automations.tsx 100.0% (82/82), when.ts 100.0% (7/7), agent.ts 100.0% (8/8), tune.ts 100.0% (1/1), workspaces.ts 100.0% (9/9), AutomationList.tsx 100.0% (5/5), ScriptFields.tsx 99.3% (143/144); survivors justified in the allowlist
