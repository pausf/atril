# effort-bar

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> abajo donde pone el modelo que se está utilizando para que se pueda poner pues en high, en medio, en extra high o incluso
> en permanent, ¿vale? Hace un diseño ahí bastante creativo de una barra, o sea, un diseño muy bonito, ¿vale? Y muéstramelo
> en el boceto, que se pueda interactuar.

## Reading

Shown first in the local sketch; built with or after `agent-chat`, whose message box it lives in.

- The box names the model and the effort; pressing it opens a card with the model and a bar that grows like a crescendo.
- The levels are Claude Code's own: low, medium, high, xhigh, max. Moved by dragging, by its labels or by the arrow keys.
- It says in words what each level is for and that more spends more; no invented figures.
- Each model offers only the levels it has. Changing it never interrupts the agent: it counts from the next message.
- To find out before its contract: whether a running Claude Code takes the change without a restart.
- Still under «reduce motion»; no meaning is carried by colour alone.

> Mejor que pongas permanent, ¿no? Y hazme otro diseño. O sea, muéstrame unos cuantos diseños de la barra.

> El permanent es un tipo de como el medium, el high y estas cosas, ¿eh? El permanent es que tú sigas hacia adelante,
> ¿vale? Y no pares, o sea, hasta que termines todo.

> Quédate con la primera, con la del crescendo.

- Six levels: Claude Code's five and «Permanent», Atril's own: the highest effort, and it goes on by itself until every part
  is done. It stops only when it needs the person, when everything is done, or at the share of the week set in the card.
  It builds on Atril's go-on after a stop, whose cap of 5 it replaces with that share.
- «Permanent» never merges nor publishes by itself, and never answers a permission for the person.
- How long a choice lasts: this message, this task, or every task.
- The design is Crescendo.


## Facts for the contract (docs read 2026-12-24)

- `/effort <level>` and `/model <name>` run in a live session without a restart, even mid-turn; effort counts from the next
  message, the model from the next request (code.claude.com/docs/en/interactive-mode.md).
- Typed with a level, `/effort` SAVES it as the person's default for every session; only `max` stays in the session
  (model-config.md). So «this task only» cannot just type it: the contract must say so or put the default back.
- `CLAUDE_CODE_EFFORT_LEVEL` outranks `/effort`. Levels vary by model.
- Session-only forms are the pickers' `s` key; no argument form exists. `--effort` and `--model` at launch are the session's
  own. A settings file edited later does not move a running session. Unsupported levels fall to the highest below.

## Decision log

### Session 2026-12-24
- Q: which design? → A: "Quédate con la primera, con la del crescendo."
- Q: what is «Permanent»? → A: "El permanent es que tú sigas hacia adelante, ¿vale? Y no pares, o sea, hasta que termines todo."
- Q: type `/effort` and `/model` in the live session, or start it again in its own conversation? → A: start it again with
  `--resume`: typed, both become the person's default in every other session of their Claude Code (assumed; if wrong, the
  change is felt sooner and the person's default moves)
- Q: «This message», as the sketch had? → A: not built: it would start the agent twice for one message (assumed; if wrong, a third choice)
- Q: (cold review) «max» was left out of the selector by model-pick, as an assumption → A: it comes in: the design chosen has «Máximo»
- Q: (cold review) Automático and «Permanent» → A: independent: the mode decides who answers, the level how far it goes (assumed)
- Q: what if the agent is working? → A: it waits for the end of the turn; nothing is interrupted (assumed)
- Q: which share of the week stops «Permanent»? → A: 20 %, and 10, 40 or 100 can be chosen (assumed)

## Outcomes

Under the message box the person reads the model and the effort of the work. Pressing it opens a card: the model, and a bar
that grows like a crescendo with six stops. Moving it changes this task, or this and every new one, without touching the
person's Claude Code. In «Permanent» the agent goes on through all its boxes and stops only for the reasons the card names.

## Scope boundaries

In: the line under the box, the card, starting the agent again with the new flags, «Permanent» and its limit, the default of
new works. Out: «this message»; the levels each account or older model lacks (Claude Code falls to the one below); any figure
of what a level costs; review sessions («Permanent» needs a checklist); changing the effort of subagents.

## Constraints

The hook runs without Atril and reads only files. Quota readings come every few minutes and may be missing. `index.ts` is at
its ceiling of lines.

## Prior decisions

- **A work's model and effort are flags of its own process**, never typed in it: typed, they are saved for every session of
  the person's Claude Code. The price is a new
  process in the same pane with `--resume`, only while the agent waits at its prompt. The session is never killed: the QA pane lives in it.
- **«Permanent» is a mark in `$ATRIL_HOME/permanent/<session>`**, which the hook reads and main removes. Without Atril open
  the limit is not watched. Ceiling: the hook also stops at 100 goes in a row, and at 6 without a tool call, before Claude Code's own 8.
- **«Permanent» never answers for the person**: a question, a permission, a merge or a push go as the work's mode says.

## Task breakdown

- Change the model and effort of a work.
- Go on until everything is done, with its limit.
- The same choice for every new work.

## Verification criteria

- **W1528** While a work is selected that is not a review session, the foot of the message box shall show a button named «Model and effort: {model}, {level}» with the model («Default model» without one) and the level («Default» without one, «Permanent» while the record holds `permanent`), and «from its next turn» while the record holds `tuning`; pressing it shall open a dialog above it with the model as radios (default, Haiku, Sonnet, Opus), the bar, what the level is for and what it spends, in words and without figures, only at «Permanent» the choice of 10, 20, 40 or 100 % of the week (20 at first), and «Keep it for» this task (at first) or every task; Escape, a press outside or the button shall close it, Escape and the button with the focus back on the button; so shall the focus leaving it, and another work taking its place.
  Proof: src/renderer/effort.test.ts the box names the model and the effort and opens the card
- **W1529** The bar shall be one `input type="range"` of six stops (low, medium, high, extra, maximum, permanent) whose `aria-valuetext` is the level and what it spends, with 49 drawn bars that light up to the stop and six labels that choose theirs; without a level of its own it shall show «Default» and stand at medium with no bar lit, and leave the level untouched unless the bar is moved; under «reduce motion» no bar shall move.
  Proof: src/renderer/effort.test.ts the bar moves by its labels and its keys
  Proof: src/renderer/effort.test.ts the bars stay still under reduce motion
- **W1530** When the card is closed and the model, the level, the share or «every task» differ from what it opened with, the window shall ask main once for `workspaces.tune(id, { model, effort, permanent, all })`, where `permanent` is the share or absent, and show what it refuses with «Try again»; main shall refuse a model or effort outside its lists, a share other than 10, 20, 40 or 100, an unknown work and a review session, before anything is written.
  Proof: src/renderer/effort.test.ts the choice is asked once, when the card closes
  Proof: src/renderer/effort.test.ts every way out asks once, and looking asks nothing
  Proof: src/main/tune.test.ts what is not a choice is refused before anything is written
- **W1531** When a choice reaches main, it shall store `model`, `effort` (`max` whenever `permanent` is given) and `permanent` in the record; if the model or the effort changed while the agent's pane is alive, it shall put `tuning: true` in the record and, once the agent waits at its prompt, replace the process of that same pane (`respawn-pane -k`, so the session, its QA pane and the terminal's client stay) by `agentArgv` with the record's flags and `--resume <id>`, the id being the name of the newest file of `transcripts/<session>` (no `--resume` without one), and drop `tuning`. A choice that changes neither, or a stopped work (no session, or its pane dead), shall only be stored; a newer choice replaces the older. The window shall list the works again every 2 s while one holds `tuning`, and every minute while one holds `permanent`.
  Proof: src/main/tune.test.ts a waiting agent goes on in its pane with its conversation and the new flags
  Proof: src/renderer/effort.test.ts the list is read again while main has something to drop
- **W1535** The agent waits at its prompt when its state is `done`, `idle`, `paused` or an end of turn, no subagent of it is running, its last stop left no background shell and Atril typed nothing in it in the last 5 seconds (`/compact`: two minutes), nor while it worked if that turn ended less than 5 seconds ago; this is read from the hook's file, also for a merged work; main shall look again every 2 s while any work holds `tuning`, also after Atril starts. While the work is in Automático, W206's «Sigue» shall wait for it and be the first message of the new process. Words the person sends (composer, «Sigue», a notice's reply, resuming) while the agent waits with `tuning` shall be the first message of the new process too; sent while a new process starts, they shall be typed once its pane says the same twice in a row, or after 10 s. Reopening a stopped work (W141) or a pane found dead shall drop `tuning`. Ceiling: a subagent that ends without its hook holds the change until the work is reopened.
  Proof: src/main/tune.test.ts a working agent is left alone until its turn ends
  Proof: src/main/tune.test.ts words sent around a change reach the agent
  Proof: src/main/tune.test.ts what is not a wait is never cut
  Proof: src/main/status-lifecycle.test.ts automatic goes on in the new process
- **W1532** Where `$ATRIL_HOME/permanent/<session>` exists, a `Stop` that would block under W217 shall do so without the cap of 5 in a row; but at 100 in a row, at 6 in a row without a tool call between them, or when this stop and the two before it said the same non-empty sentence, the hook shall write `needs-you` with `kind: turn-end`, `why: 'stuck'` and W291's `box`. A pause, a question and a permission shall count as at any other level, and the work's mode (W205 to W207) shall answer as it does, except that Automático shall not answer a `stuck` one.
  Proof: src/main/agent-hook-stop.test.ts a permanent agent goes on past five and stops when it goes round
- **W1533** When main stores `permanent`, it shall write that file with the share, the 7-day reading of that moment (null without one) and its `resetsAt`, keeping the first reading when only the share changes; on each quota reading, for each mark: without a first reading it shall take this one; in another week it shall count from 0; and when the reading is `share` points or more over the first, or 100, it shall remove the mark and the record's `permanent`, leave `effort` at `max`, and tell the person «{work} has spent its share of the week» with «It has used the {n} % you gave it: it goes on without «Permanent».» once, as a quota notice that opens the work. Another level, or forgetting the work, shall remove the mark.
  Proof: src/main/tune.test.ts the share of the week ends the permanent mark once
- **W1534** When a choice is for every task, main shall also keep `startWith: { model, effort }` in `ui.json` («Permanent» as `max`), and «New work» and «Start» shall open with it instead of «Default», their effort selector offering «Maximum» too.
  Proof: src/renderer/effort.test.ts new works start with what was kept for every task
- **W137** (amended) When a workspace opens from «Nuevo trabajo» or «Empezar» with an effort of `low`, `medium`, `high`, `xhigh` or `max`, the agent command shall carry `--effort <level>` before the prompt and the record shall keep `effort`; with `default` or no effort the command has no `--effort` and the record has no `effort` field; any other value is refused in main with ««{effort}» no es un esfuerzo disponible» before anything runs. (What «Empezar» shows is W766's.)
  Proof: src/main/agent.test.ts effort reaches the command only from the list
  Proof: src/main/jira/start.test.ts an unknown effort is refused before anything runs
- **W142** (amended) If reopening is asked for an unknown id, a workspace whose agent is not stopped, a folder that no longer exists, or `more: true` at `xhigh` or `max`, then Atril shall start nothing and answer — «Ese trabajo ya no existe», «Este trabajo ya está abierto.», «La carpeta de {branch} ya no existe.» with `fix: 'forget'`, «Ya está en el esfuerzo más alto.»; if tmux fails to start, it shall end any half-made session and answer «tmux no ha podido arrancar el agente.» with the message as `detail` and `fix: 'terminal'`.
  Proof: src/main/workspaces.test.ts reopening refuses what it cannot do
- **W143** (amended) While the selected workspace's agent is stopped (dead session, or dead pane: the bar then sits above the terminal), the centre shall show «{branch} está parado: su sesión de tmux ya no existe (un reinicio o tmux cerrado).», «Su agente no sigue hasta que lo vuelvas a abrir.», a «Volver a abrir» button and, below `xhigh` and `max`, «Seguir con más esfuerzo»; the terminal tip shall not show; both buttons are disabled while a reopen runs, so a second click sends nothing; a refusal shows with `Problem`, its button as in W135.
  Proof: src/renderer/reopen.test.ts a stopped work offers to reopen
- **W217** (amended) When the hook gets `Stop`, W228, W229 and W219 do not hold, the session has no pause mark (W86), fewer than 5 blocks are in a row (W218), or W1532 allows more, and at least one `.agents/changes/*/proposal.md` under the repo root has an open box, then the hook shall print `{"decision":"block","reason":…}` whose reason names every change with open boxes and its count, and write `state: working` with no `kind`. The repo root is the nearest folder at or above the payload's `cwd` that holds `.git` (a file or a folder); without one, nothing is open. An open box is a line matching `^\s*[-*]\s+\[ \]`, outside a ``` fence, between the `## Checklist` heading and the next `## ` heading.
  Proof: src/main/agent-hook-stop.test.ts a stop with open boxes keeps the agent going
  Proof: src/main/agent-hook-stop.test.ts only open boxes under the checklist of the repo count
- **W225** (amended) If a `Stop` would block under W217 but 5 blocks are already in a row without W1532's mark, or the session has a pause mark, then the hook shall print nothing and write `needs-you` with `kind: turn-end`, as before this change.
  Proof: src/main/agent-hook-stop.test.ts keeping going stops after five blocks in a row
  Proof: src/main/agent-hook-stop.test.ts a paused agent is never kept going
- **W291** (amended) When the hook writes W225's fallback because 5 blocks are already in a row without W1532's mark (not because of the pause mark), it shall also write `why: 'cap'` and `box`: the text after `[ ]` of the first open box of the first change W217 lists, whitespace collapsed and clipped to 120 characters.
  Proof: src/main/agent-hook-stop.test.ts the keep-going cap names the box it is on
- **W293** (amended) For a `turn-end` wait, main shall pass `why` (`stuck` when the file says so, else `loop` when `repeat` ≥ 1, else `cap` when the file says so, with its `box`) and `said` to the card, and the card shall head, first match: `stuck` → «Da vueltas sin avanzar: puede estar atascado» with its box as `cap`; `loop` → «Se repite: parece un bucle» with «Pausar» after «Sigue»; `cap` → «Ha parado 5 veces con casillas abiertas: puede estar atascado» and, with a box, «Va por: {box}»; `said` → «Para porque: “{said}”»; otherwise W202's.
  Proof: src/main/status-answers.test.ts the wait carries why the agent stopped
  Proof: src/renderer/components/agentcard.test.tsx a go-on card says why the agent stopped

## Approach

### Summary

A new `src/main/tune.ts` holds the choice, the waiting restart and the mark; `reopenWorkspace` already starts a work again in
its conversation when it is stopped; a live one only changes the process of its pane. The hook gains one branch in `decideStop`. The window gains one component.

### Technical context

`workspaces.ts` (record, `reopenOnce`), `status.ts` (`onChange` tells an agent reached its prompt), `usage.ts` (`emit`),
`resources/keepgoing.mjs` and `claude-hook.mjs`, `Composer.tsx`/`ContextLine`, `StartDialog`, `OwnTaskDialog`, `ui.ts`.

### Alternatives

| Considered | Why it lost |
|---|---|
| typing `/effort` and `/model` | they are saved as the person's default everywhere |
| driving the picker and its `s` key | a screen that changes between versions, driven blind |
| the hook reading the quota | it has no token and must stay fast |

### Risks

| Risk | What catches it |
|---|---|
| a start again loses the conversation | `--resume` with the id of its own newest transcript, never the folder's last; waits for subagents and shells |
| the restart reads as a stop and warns | the pane never dies: tmux replaces its process; a poll during it still sees the same pane |
| «Permanent» spends a week in a loop | the going-round rules, the share, the ceiling of 100 |
| two starts at once | one look at a time in `tune.ts`, and W141 refuses a live agent |

### Validation and rollback

`pnpm check`, mutation on `tune.ts`, `keepgoing.mjs` and `Effort.tsx`, and the real app with a fake `claude` that prints its
arguments, at 1440, 1240 and 900 in both themes. The cap's test must be seen red without the mark. Not checked: a real Claude
Code. Rollback: revert; the marks and `startWith` are ignored by the previous version.

### Complexity deliberately kept

The pending `tuning` flag lives in the record, not in memory: Atril may close before the turn ends.

## Checklist

- [x] the model and effort of a work change from under its box · Closes: W1528, W1529, W1530, W1531, W1535, W137, W142, W143
  Evidence: effort.test.ts, tune.test.ts, agentcard.test.tsx green; driven in the real app and recorded · Mutation: Effort.tsx 98.7% (308/312, floor 80), tune.ts 97.1% (235/242), status.ts 100% (161/161), survivors covered after the run or in the allowlist; wiring in main and the preload, no unit test
- [x] «Permanent» goes on until all is done, with its limit · waits on box 1 · Closes: W1532, W1533, W217, W225, W291, W293
  Evidence: agent-hook-stop.test.ts, tune.test.ts, avisos.test.ts green · Mutation: avisos.ts 100% (14/14), agent.ts 100% (15/15), notify.ts 100% (11/11), Avisos.tsx 87.5% (7/8, covered after the run)
- [x] new works start with the choice kept for all · waits on box 1 · Closes: W1534
  Evidence: effort.test.ts, mode.test.ts, ui.test.ts green · Mutation: ui.ts 100% (16/16), StartDialog.tsx 100% (3/3), startWith.ts 85.7% (6/7), in the allowlist

## Review findings

Cold review of 2026-12-24, ten findings, all fixed:

1. blocks: a test still listed `max` as refused → list changed.
2. blocks: a message typed into a process about to restart or starting → `say` (W1535).
3. should-fix: a merged work restarted mid-turn → the hook's state decides.
4. should-fix: closing compared with the current work → compares with what it opened with.
5. should-fix: a paused agent with a background shell restarted → it waits.
6. should-fix: a choice made during the change was lost → the flags are read as the mark goes.
7. should-fix: Escape after pressing the card's text → the card takes the focus.
8. should-fix: a dead pane waited for ever → it counts as stopped.
9. should-fix: five promises with no test → tests.
10. nit: the focus leaving and another work left the card or lost the choice → both close it.

Decided on the way: Automático does not answer a `stuck` stop (W1532).

From the mutation runs (first 80.5% in status.ts and 82.1% in tune.ts, most of it with no reason written): a press outside the
card, a turn that ends long after something was typed, a paused agent with a subagent, «Sigue» in Automático and the quota
notice had no test. Spare guards went: a key, a condition on Automático, and what React or the hook's file already said.
