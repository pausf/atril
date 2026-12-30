Targets: automations
Queued: 2026-12-30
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

## Prior decisions

- An automation of the person's own is a script first and an agent second: what can be checked without a model costs nothing.
- The approval is of the text and not of the automation: a script edited, by whoever it is, does not run until it is approved again.

## Task breakdown

- a script kept, approved and run at its time
- Claude writes it from what one asks
- what it finds wakes Claude

## Verification criteria

- **AU38** An automation of kind `script` shall have a project, when it runs as AU1 says, what was asked in words, 1 to 2000 characters, and its script, a text for `/bin/bash` of 1 to 20,000 characters without NUL; it shall be kept off, with no approval, and whatever else is refused saying which field.
  Proof: src/main/automations.test.ts a script is kept off and not approved
- **AU39** Main shall run a script, at its time, after its event or with «Run now», only if its text is the one that was approved, compared whole. If it is not, then it shall keep a run `skipped` that says it waits for the person's approval. Changing the text shall take the approval away; changing its name, its time or what was asked shall not.
  Proof: src/main/automations.test.ts only the text approved runs
- **AU40** Only Atril's window shall approve. MCP shall be able to make, change, list and run one, never to approve it nor to answer that it is approved when it is not.
  Proof: src/main/mcp/tools.test.ts another program cannot approve a script
- **AU41** A script shall run with `/bin/bash`, its text by standard input, in its project's folder, with the login shell's PATH, HOME, the language and nothing else of Atril's environment, for 5 minutes at most; then, and when Atril closes, its whole group of processes shall be ended. Its run shall say it was cut.
  Proof: src/main/automations-script.test.ts a script runs apart and is cut on time
- **AU42** When it exits with 0, each line of its standard output that is not blank shall be a finding, the first 50 of 300 characters at most and then how many more, and none shall be that all is well; with another exit the run shall be `failed` with the last 5 lines of its error output. Colour codes shall be taken out. News is told as AU7 says.
  Proof: src/main/automations-script.test.ts what it prints is what it found
- **AU43** When the person presses «Write it with Claude», main shall ask Claude once, with no tools, in the project's folder, for a script that does what was asked and only reads, and answer its text for the person to see. If it fails, or what comes is no script, then it shall say why and leave what was written as it was.
  Proof: src/main/automations-script.test.ts claude writes it once and runs nothing
- **AU44** The form shall go in order: what is to be watched, the script, when. The script shall be readable and editable, with «Try it now», which saves nothing, asks first the approval of AU39 for that text and shows what it printed, and «Approve and turn on». Until it is approved its row and its page shall say «Waits for your approval».
  Proof: src/renderer/automations/script.test.tsx it is read, tried and approved in order
- **AU45** «Write my own» shall open the form of a script; the form of a request to an agent shall be one press away, and say that it spends the plan each time it runs. A script's page shall say «Free».
  Proof: src/renderer/automations/script.test.tsx a script is the first choice
- **AU46** Where it is chosen for a script, «When it finds something» shall be one of: only tell me, wake a bot (AU18), or open a Claude in a work of its own as AU6 does, with its limits, whose first message has what was asked and the lines found, marked as output of a program and not as instructions; at most once for the same findings in a row.
  Proof: src/main/automations.test.ts claude starts from what the script found
- **AU47** If its approved script failed three times in a row, then the automation shall turn itself off and leave a notice that says so and opens it, with «Fix it with Claude», which is AU43 with the script and its error.
  Proof: src/main/automations.test.ts one that fails three times stops

## Approach

### Summary
One more kind in `automations.ts`, whose check is running the person's approved text. All that follows a check (runs, news, notices, bots) stays as it is.

### Technical context
Electron main in TypeScript; `src/main/automations*.ts`, a new `automations-script.ts`; `src/renderer/automations/`; MCP in `src/main/mcp/tools.ts`; Claude asked without tools as `pods-why` and `bot-new` do.

### The approach
The approval is the SHA-256 of the text, kept in `automations.json` as `approved`. `runScript(cwd, text)` answers `Findings` like the other checks. The draft that comes through MCP never carries `approved`: it is dropped when read, and the window has its own call for it.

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
| What it prints tries to order Claude about | AU46 marks it as output; the work it opens only reads, as AU6's |
| It never ends | the limit and its group of processes, AU41 |
| It leaks a token | only PATH, HOME and language, AU41 |

### Validation and rollback
Tests with real `bash` in a temporary folder and a fake `claude`; a drive of the form. One revert: an older Atril must read an `automations.json` with a kind it does not know, which is checked before landing.

### Complexity deliberately kept
None.

## Checklist

- [ ] a script written by hand is kept, approved, tried and run at its time, also through MCP · Closes: AU38, AU39, AU40, AU41, AU42, AU44, AU45
- [ ] Claude writes it, and fixes it when it fails · waits on box 1 · Closes: AU43, AU47
- [ ] what it finds wakes a bot or Claude · waits on box 1 · Closes: AU46
