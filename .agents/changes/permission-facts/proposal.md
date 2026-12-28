# permission-facts

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «Como se ve cuando necesita permiso para hacer algo ?» · «para lo de permitir el de parece seguro pero me falta el botón permitir siempre no?» · «Me encanta adelante» (Pau, 27 Dec 2026).

## Reading

When an agent asks for permission, the card says in plain words what the command does and whether it looks safe, and lets one say yes this time, always in this work, or no. What cannot be undone never has «always».

## Decision log

### Session 2026-12-27
- Q: Which design? → A: «Looks safe», with what it does in a few lines, and «Allow always» beside; a red «Careful» without it when it cannot be undone.
- Q: Who judges? → A: fixed rules of Atril, no question to Claude; what they do not know they say they do not know (assumed).
- Q: What does «always» cover? → A: that kind of command, «pnpm test», only in that work and until it is closed or the person takes it back (drawn and approved).
- Q: Do the lines promise? → A: no: a test may do anything, so «should not» and not «does not» (assumed; the drawing said «No cambia tu código»).
- Q: Spec reviewer, 27 Dec: options that run another program, quotes, globs and `npx` got through → A: «safe» is a short list of what is known, options included, and not a list of what is forbidden; what only looks at files leaves it, since Claude Code already lets it through by itself (assumed).
- Q: Same, several requests at once → A: when it is not known which is on screen, no command is shown rather than the wrong one (assumed).
- Q: Same, «always» over the person's own rule of asking for that kind → A: it wins in that work: they said so after it (assumed).

## Scope boundaries

In: `resources/{claude-hook,permission}.mjs`, `src/main/{agent,status}.ts`, `src/preload/{api,phone}.ts`, `src/renderer/components/AgentCard.tsx`, `src/renderer/phone/Answer.tsx`, the phone's `ops.ts`, the MCP tools, `closeWork`, their styles, the user map.
Lands after `chat-console`.
Out: the permissions of bots, that OpenBot asks in its own way; Claude Code's own rules and modes, that go on as they are; «always» for editing files or for other tools; a rule for a whole project.

## Outcomes

One can decide on a permission without knowing the command, and is not asked ten times for the same harmless one.

## Constraints

- A rule is only applied by the hook when Claude Code was about to ask (`PermissionRequest`): the person's deny rules go first.
- What asks before a push in automatic mode (W59) goes on asking.
- The hook answers nothing when in doubt: the person is asked.
- Atril's Electron runs the hook as Node: no dependencies.

## Prior decisions

- The rules are Atril's own file per work and not `updatedPermissions` of Claude Code: with the destination `session` they are lost on reopening, and the others write in the project's folder or the person's.
- «Always» is stored as a kind (`pnpm test`) and each new command is judged whole again before being let through: the kind alone would let `pnpm test; rm -rf .` through.

## Task breakdown

- The hook says exactly what is asked for.
- The card tells what it does.
- Always, in this work.
- The phone and other AIs.

## Verification criteria

- **W1712** When Claude Code is about to ask for a permission (`PermissionRequest`), the hook shall write `needs-you` of kind `permission` with the tool and what it works on, as W198 has them, of that same request and not of the last tool used, whatever tools run beside it; while it waits, a `permission` Notification and what other tools do shall leave the state, and its time, as they are. When another, different one comes while the first still waits, the state shall say `several` and no tool. A request shall stop waiting when that same tool ends, well or badly, on that same thing; when the person writes; when Claude asks its own question; or at the end of the turn; and when others are left, those shall be the wait, with a time of its own. When a wait takes the place of another, the window shall be told, and its card shall show the new one. A request of `AskUserQuestion` or `ExitPlanMode` shall change nothing. Ceiling: one test holds a case per clause; two hooks in the same instant may leave the last one alone; of two requests that are the same, the end of one ends both; one that another program's hook denies waits until the turn ends.
  Proof: src/main/agent-hook-waits.test.ts a permission names the one that is asked for, not the last tool
  Proof: src/main/status.test.ts a wait that takes the place of another is told
- **W198** (amended) On every PreToolUse the hook shall remember, per session, the tool name and what it works on (the command for `Bash`, whole and with its line breaks; the path for `Edit`/`Write`/`MultiEdit`, else nothing); when it writes a `permission` wait without W1712's it shall store that pair as `{ tool, summary }`, and the question shall show it with its line breaks.
  Proof: src/main/agent-hook-waits.test.ts a permission names the tool it waits for
- **W1713** While a wait says `several`, the card shall read «Asks for several permissions at once: the terminal shows which one goes first», without facts nor «Always allow», with «Allow» and «Deny» for the one on screen; the phone shall show it as one whose command is not known (PH16).
  Proof: src/renderer/components/agentcard.test.tsx several permissions at once do not show the wrong one
- **W1714** Main shall judge a command by fixed rules into `safe`, `careful` or `unknown`, with up to three facts, each good, bad or neutral. `careful`: a push, and with force that it overwrites what is there; deleting files, with `rm`, `git clean` or `git reset --hard`; publishing a package; `sudo`; what is downloaded and given to a shell; `kubectl` other than looking; creating or merging an MR. `safe`: only a command of one line whose words, parted by single spaces, have nothing but letters, digits and `_@%+=:,./-`, and that starts exactly with one of: `npm`, `pnpm`, `yarn` or `bun`, with or without `run`, and `test`, `lint` or `typecheck`; `pnpm exec` or nothing, and `vitest`, `jest`, `eslint` or `pytest`; the same and `tsc` with `--noEmit` among its words; `go test`; `cargo test`; `git` and `status`, `log`, `diff` or `show`. Of the words that follow, one that starts with `-` shall be in the list of known ones (`--`, `--run`, `run`, `--coverage`, `--silent`, `--verbose`, `--ci`, `--bail`, `--watch=false`, `--noEmit`, `--stat`, `--oneline`, `--cached`, `--staged`, `--name-only`, `-v`, `-x`, `-q`), and none shall be `init`, start with `/` or `@`, have `..` or name `.env`, a key, a secret, a token or a credential. Everything else is `unknown`, and installing packages and `npx` say that they go to the internet; `--coverage` adds that it writes in the folder of the coverage. A dangerous part anywhere in a longer command makes it `careful`, whatever the quotes and comments before it, and in capitals too; the plain message of a commit or an MR is not one. An edit is `unknown` with «Changes {file}». Ceiling: rules over the text; what a script of the project does inside is not known, so its facts say «should not».
  Proof: src/main/permission.test.ts each command is judged by what it says
- **W201** (amended) For a `permission`, the card shall have, in its title, «Looks safe» with a shield, «Careful» with a warning in the colour of what is wrong, or «Wants to run a command» («Wants to use {tool}», «Wants permission to go on» with no tool); the whole command with its line breaks and «Copy»; the facts of W1714, each with its sign, and «Atril does not know this command» for `unknown` without any; and «Deny», its key shown as `Esc`, and «Allow», shown as `1`. When `careful`, «Allow» shall say «Allow this time», not be the button in colour, and «This one is always asked.» be under it. Where W1715 allows it, «Always allow» between both, without a key, and under them «“Always” is for “{kind}” and only in this work.»
  Proof: src/renderer/components/agentcard.test.tsx a permission card allows or denies
  Proof: src/renderer/components/agentcard.test.tsx a permission says what it does and how safe it looks
- **W1715** When «Always allow» is pressed, the window shall say with which command (`{ always: <command> }`); if that is the one that waits, it is of `Bash` and `safe`, main shall keep its kind in `allowed/<session>` of Atril's folder, and then allow it as W75; if it could not be kept, it shall allow nothing and say so; otherwise it shall do nothing and say that this one is always asked, or that it no longer waits. The kind is the words of W1714's list that it starts with, without `run`: `pnpm test`, `pnpm exec vitest`, `git diff`. When the hook gets a `PermissionRequest` of a `Bash` whose command is `safe` and whose kind is kept for that session, it shall allow it and leave the state as it was; on any error or doubt it shall answer nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/status-answers.test.ts always is kept for this work, and only for what looks safe
  Proof: src/main/agent-hook-waits.test.ts what is always allowed is not asked again, and nothing else passes
- **W1716** While a work has kinds kept, its «Activity» shall say over the list «Does not ask for» with each kind and «Ask again», which takes it out; closing the work shall delete them, and reopening it as a new one shall start with none.
  Proof: src/renderer/activity.test.ts what is not asked is seen and taken back
  Proof: src/main/close.test.ts closing a work forgets what it was always allowed

## Approach

### Summary

One file of rules, `resources/permission.mjs`, read by the hook and by main; a file per work with what is always allowed; and the card drawn from what they say.

### Technical context

`resources/trees.mjs` is already shared this way. `PermissionRequest` runs when Claude Code is about to ask and takes `{ hookSpecificOutput: { hookEventName, decision: { behavior: 'allow' } } }`; it has no `tool_use_id`. Not verified against the real one: whether several requests of one turn run their hooks at once.

### The approach

- `resources/permission.mjs`: `judge(command)` → `{ verdict, facts: [{ sort, say, with? }], kind? }`. Facts are keys that the window translates.
- `resources/claude-hook.mjs`: `PermissionRequest` in `HOOK_EVENTS` and its branch, before the activity line.
- `src/main/status.ts`: `waitOf` adds `judged`; `answerAgent` takes `{ always: command }`.
- `closeWork` deletes `allowed/<session>` beside the other files of the session.

### The alternatives it beat

- `PreToolUse` answering `allow`: it would speak before the person's own `ask` rules had their say, for every command and not only for those about to be asked.
- Asking Claude whether it is safe: it costs, takes seconds with the agent stopped, and whoever wrote the command could convince it.

### Risks

- A test of the project may do anything, and the agent writes the tests: it is the same that Claude Code's own «don't ask again» accepts; hence only in that work, seen in «Activity» and taken back there.
- An older Claude Code without `PermissionRequest`: the Notification goes on saying it, with W198's pair.

- The end of a tool that never comes (an older Claude Code, or one that says its input in another way): the card would go on asking until the end of the turn.

### Validation and rollback

The hook run for real as a process with each payload; the app driven with a fake agent that asks, light and dark, 900 px, and the phone at 390 px. One revert; the files `allowed/*` are left without a reader.

### Complexity deliberately kept

`several`: without it, two commands asked for at once would show one and allow the other.

## Review findings

Cold work-reviewer, 28 Dec 2026: every proof passed, one of them now and then red; eight findings.

1. `blocks · sometimes · sticks` a tool that ran beside a waiting permission took its place, so the card could show one command with another on screen. Fixed: the hook keeps what is asked for until that same thing ends. Seen red.
2. `should-fix · rare · sticks` a quote or a comment before a dangerous command made text of it. Fixed: quotes are read from the start, and nothing is taken out when they nest. Seen red.
3. `should-fix · rare · sticks` `pytest @opts.txt` looked safe. Fixed: no word starts with `@`. Seen red.
4. `should-fix · sometimes · self-heals` the test of W1716 was red one time in seven. Fixed: it waits for the list it asked for.
5. `nit · rare · self-heals` `vitest init browser` looked safe. Fixed. Seen red.
6. `nit · rare · sticks` with a blank at the end, the card offered «Always» and the hook asked again. Fixed: both read the same text. Seen red.
7. `nit · rare · sticks` `RM` was not `careful`, and the Mac's disk runs it. Fixed. Seen red.
8. `nit · always · sticks` the fix of the phone's MR is not of this contract. It comes from the branch below, which lands first.

Seen in the app after it: with one permission in the place of another, the card went on showing the first command, because the window is only told of a change of state. Fixed, seen red. The answer given to the one before was drawn on it too, seen red; at 700 px a long command pushed the buttons out of view; and the `1` of «Allow» was white on white.

## Checklist

- [x] the permission that is asked is the one shown · Closes: W1712, W1713, W198
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: allowed.ts 98.1% (52/53), answers.ts 100.0% (18/18), tools.ts 100.0% (9/9), status.ts 98.9% (91/92), workspaces.ts 100.0% (13/13), AgentCard.tsx 97.7% (125/128), Permission.tsx 100.0% (97/97), ActivityFeed.tsx 97.5% (39/40), Answer.tsx 100.0% (48/48), copied.ts 93.3% (14/15); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] it says what it does and how safe it looks · Closes: W1714, W201
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: allowed.ts 98.1% (52/53), answers.ts 100.0% (18/18), tools.ts 100.0% (9/9), status.ts 98.9% (91/92), workspaces.ts 100.0% (13/13), AgentCard.tsx 97.7% (125/128), Permission.tsx 100.0% (97/97), ActivityFeed.tsx 97.5% (39/40), Answer.tsx 100.0% (48/48), copied.ts 93.3% (14/15); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] always, in this work, and back · Closes: W1715, W1716
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: allowed.ts 98.1% (52/53), answers.ts 100.0% (18/18), tools.ts 100.0% (9/9), status.ts 98.9% (91/92), workspaces.ts 100.0% (13/13), AgentCard.tsx 97.7% (125/128), Permission.tsx 100.0% (97/97), ActivityFeed.tsx 97.5% (39/40), Answer.tsx 100.0% (48/48), copied.ts 93.3% (14/15); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] from the phone and from outside · Closes: PH62, MC24
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: allowed.ts 98.1% (52/53), answers.ts 100.0% (18/18), tools.ts 100.0% (9/9), status.ts 98.9% (91/92), workspaces.ts 100.0% (13/13), AgentCard.tsx 97.7% (125/128), Permission.tsx 100.0% (97/97), ActivityFeed.tsx 97.5% (39/40), Answer.tsx 100.0% (48/48), copied.ts 93.3% (14/15); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
