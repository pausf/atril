# attacca-default

Tracker: none
Targets: workspaces

## The ask, verbatim

> en atril /libretto-attacca por defecto

## Reading

Starting a work in Atril should run `/libretto:libretto-attacca` by default instead of `/libretto:libretto-flow`; today only the «auto» toggle in `OwnTaskDialog.tsx` picks attacca. Also check what Start from Jira (W766), `forge/openmr.ts` (`libretto-flow`) and `libretto.ts` (`write-spec`) send.

## Decision log

- Q: which starts change? → A: every start of a new task: «New task», Empezar's dialog, its one click (I20), the phone, the line, a queued idea and the MCP tools (assumed).
- Q: does the app remember the last mode chosen in a dialog? → A: no (`startWith` keeps model and effort only), so each dialog opens on Automatic and nothing new is stored (assumed).
- Q: «Continue» on your own MR (`/libretto:libretto-flow`), review, conversation, retro, automations → A: not new tasks: their command stays (assumed).
- Q: a queued idea → A: it is a new task: `/libretto:libretto-attacca <name>` replaces `/libretto:write-spec <name>`, with the push marker (assumed).
- Q: the push consent → A: unchanged: every attacca work Atril starts carries the marker of W59, so `git push`, `gh pr create` and `glab mr create` are asked (assumed).
- Q: an outside AI → A: it still cannot choose the mode, and the tools that now start an agent that goes on alone (open_work with a task, start_idea, line_up) wait for the person's yes, as start_task does (assumed).
- Q: tasks already waiting in line without a mode → A: they were left Manual and stay Manual (assumed).
- Q: the dialog's line → A: the Automatic card says «Goes on alone, taking the recommended answers; asks before pushing, opening a request or merging» (assumed).
- Q: what does Automatic ask before, now that it is everybody's? → A: also a merge and a release (W59), and Atril never answers a question about merging, pushing, publishing or releasing (W205) (assumed).
- Q: a start with no mode control → A: it shows the Automatic card's text: a grey line on the phone's sheet and over the queued ideas, the tooltip of the one-click Start (assumed).

## Outcomes

A task started in Atril, through any door, runs Libretto's attacca unless the person picked Manual in that dialog; pushing and opening requests are still asked.

## Scope boundaries

**In:** the one rule, the two start dialogs, the line, queued ideas, the phone, the MCP tools.

**Out:** `forge/openmr.ts`, reviews, conversations, retro, automations; the bundled Libretto payload; remembering the mode; the «Sigue» of W206.

## Constraints

- No attacca work starts without the marker of W59.
- No new screen and no new colour.

## Prior decisions

- W59: an automatic work asks before pushing.
- MCP: from outside nobody chooses the mode; what starts an agent that goes on alone waits for the person's yes. It replaces «From outside no agent starts in auto mode» (26 dic).

## Task breakdown

1. The rule in `workspaces.ts`, used by every door.
2. Dialogs, line, idea, phone.
3. MCP leaves.

## Verification criteria

- **W1730** When a task is started without the mode saying `false`, Atril shall send `/libretto:libretto-attacca <key, name or trimmed text>`; only when it says `false` shall it send `/libretto:libretto-flow …`.
  Proof: src/main/agent.test.ts a task goes on alone unless the person said no
- **W58** (amended) Where the start request of a task (Empezar's dialog and its one click, Nueva tarea, Nuevo trabajo with text, the line, the phone, the MCP tools) does not carry `auto: false`, Atril shall start the agent with the single argument `/libretto:libretto-attacca <key or trimmed text>`, store `auto: true` in the workspace record (`mode` stays `in-place | worktree`) and carry it in `WorkspaceView`; with `auto: false` it shall send `/libretto:libretto-flow …` and store no field. A start without a task shall carry the field only where it says `true`.
  Proof: src/main/agent.test.ts automatic mode starts attacca and is recorded
- **W61** (amended) Empezar's dialog, Nueva tarea and Nuevo trabajo once it has text shall offer Manual and Automático (selected when the dialog opens) as two selectable cards in one radio group, each radio named by its title and described by its own line — Manual «Se para con la spec y el plan escritos y te pregunta», Automático «Sigue solo con las respuestas recomendadas; te pregunta antes de subir, abrir una petición o fusionar»; Nuevo trabajo without text offers none; an automatic work shows «Auto» in its header (W112), and in its row once merged (W820).
  Proof: src/renderer/inbox/mode.test.ts the start dialogs offer manual or automatic
- **W102** (amended) When the person starts a queued idea, Atril shall open a workspace in that repo on branch `feat/<name>`, remove the `Queued:` line from that workspace's `proposal.md` and commit it there as `docs(queue): start <name>`, and send `/libretto:libretto-attacca <name>` as the first message, the work being automatic (W58); if opening fails, then it shall return the error and commit nothing.
  Proof: src/main/libretto.test.ts starting a queued idea opens its work at attacca
- **W59** (amended) While the marker `$ATRIL_HOME/auto/<session>` exists, the hook shall answer a PreToolUse for Bash whose command, once W420's heredoc bodies and W421's quoted strings are left out (a quoted word with no space that holds `/merge` stays) and lines ending in `\` are joined, matches `/\bgit\b[^;&|\n]*?\spush\b|\bgh\b[^;&|\n]*?\spr\s+(?:create|merge)\b|\bglab\b[^;&|\n]*?\smr\s+(?:create|merge|accept)\b|\b(?:gh|glab)\b[^;&|\n]*?\sapi\s[^;&|\n]*?\/merges?(?![\w-])|\b(?:gh|glab)\b[^;&|\n]*?\srelease\s+(?:create|upload)\b|\b(?:npm|pnpm|yarn|bun|cargo)\b[^;&|\n]*?\spublish\b/` by printing exactly `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"Modo automático: confirma antes de subir"}}`; for any other command or tool, or without the marker, it shall print nothing. Ceiling: a push, a merge or a release inside a script the command calls, or a merge asked through `gh api graphql` or `curl`, is not seen; a `push` word after `git` in the same unquoted segment, a word inside a `sh -c` argument, or in a heredoc with no delimiter line, only adds a question; `$(…)` inside double quotes or an unquoted heredoc body is not seen; whether a person's own bypass mode or allow rule overrides «ask» is the host's (unverified).
  Proof: src/main/agent.test.ts the hook asks before an automatic push
  Proof: src/main/agent.test.ts the hook asks before an automatic merge
  Proof: src/main/agent.test.ts the hook asks before an automatic release
- **W205** (amended) While a workspace is in Automático, when it enters `needs-you` with `kind` `question`, no question of the call is `multiSelect` and none of them talks about merging, pushing, publishing or releasing, in English or Spanish, in its text, header, option labels or descriptions, Atril shall answer every question with the option marked recommended (else the first), by itself, adding no notice and showing no card, and show «Decidió: {label}» in the row's activity; any other call stops as Manual does.
  Proof: src/main/status-lifecycle.test.ts automatic answers its own questions with the recommended option
  Proof: src/main/status-lifecycle.test.ts automatic leaves to the person what would merge, push or publish
  Proof: src/main/consent.test.ts a question of merging, pushing, publishing or releasing, in either language
- **W1733** Where a start is automatic with no mode control (the phone's New task sheet, «Empezar» of a queued idea, the one-click Start of a task and of the board) and in the tour, Atril shall say that it goes on alone and asks before it pushes, opens a request or merges: the Automatic card's text «Sigue solo con las respuestas recomendadas; te pregunta antes de subir, abrir una petición o fusionar» as a grey line, a tooltip, or the tour's own sentence.
  Proof: src/renderer/phone/more.test.tsx a task is asked for over what was on screen
  Proof: src/renderer/libretto.test.ts the Libretto screen shows the queue and queues an idea
  Proof: src/renderer/inbox/projects.test.tsx each row says its project or asks for it
  Proof: src/renderer/board/board.test.tsx each step does what it says
  Proof: src/renderer/tutorial.test.ts the tour says what a start does

## Approach

`unattended(auto)` in `workspaces.ts` is the only place that reads the mode: anything but `false` is yes. `flowPrompt` and `openWorktree` (record and W59 marker) both use it, so the command and the marker cannot disagree. Doors stop turning a missing mode into Manual and carry `false` through.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| each door sends `auto: true` | four copies of the default, and a new door starts Manual |
| the MCP tools keep sending `false` | the doors would disagree |
| the MCP tools without leave | an outside AI would start an agent that goes on alone, unasked |

### Risks

- W205 and the hook read words and command forms: a consent asked in other words, or a merge through `curl` or `graphql`, gets past.

## Checklist

- [x] The rule, `openWorktree`, Jira, the phone and the queued idea (W1730, W58, W102, W766, I6)
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-start.ts 100.0% (15/15), consent.ts 100.0% (19/19), start.ts 100.0% (10/10), libretto.ts 100.0% (4/4), line.ts 100.0% (10/10), tools.ts 100.0% (4/4), ops.ts 100.0% (10/10), status.ts 85.7% (12/14), workspaces.ts 100.0% (16/16), Line.tsx 100.0% (7/7), Board.tsx 100.0% (16/16), ModePicker.tsx 100.0% (5/5), OwnTaskDialog.tsx 100.0% (25/25), StartDialog.tsx 100.0% (15/15), TaskRow.tsx 100.0% (5/5), Libretto.tsx 100.0% (6/6), Tour.tsx 100.0% (10/10); survivors justified in the allowlist
- [x] The dialogs (W61)
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-start.ts 100.0% (15/15), consent.ts 100.0% (19/19), start.ts 100.0% (10/10), libretto.ts 100.0% (4/4), line.ts 100.0% (10/10), tools.ts 100.0% (4/4), ops.ts 100.0% (10/10), status.ts 85.7% (12/14), workspaces.ts 100.0% (16/16), Line.tsx 100.0% (7/7), Board.tsx 100.0% (16/16), ModePicker.tsx 100.0% (5/5), OwnTaskDialog.tsx 100.0% (25/25), StartDialog.tsx 100.0% (15/15), TaskRow.tsx 100.0% (5/5), Libretto.tsx 100.0% (6/6), Tour.tsx 100.0% (10/10); survivors justified in the allowlist
- [x] The line (AU11, AU12)
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-start.ts 100.0% (15/15), consent.ts 100.0% (19/19), start.ts 100.0% (10/10), libretto.ts 100.0% (4/4), line.ts 100.0% (10/10), tools.ts 100.0% (4/4), ops.ts 100.0% (10/10), status.ts 85.7% (12/14), workspaces.ts 100.0% (16/16), Line.tsx 100.0% (7/7), Board.tsx 100.0% (16/16), ModePicker.tsx 100.0% (5/5), OwnTaskDialog.tsx 100.0% (25/25), StartDialog.tsx 100.0% (15/15), TaskRow.tsx 100.0% (5/5), Libretto.tsx 100.0% (6/6), Tour.tsx 100.0% (10/10); survivors justified in the allowlist
- [x] The MCP tools (MC14, MC15)
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-start.ts 100.0% (15/15), consent.ts 100.0% (19/19), start.ts 100.0% (10/10), libretto.ts 100.0% (4/4), line.ts 100.0% (10/10), tools.ts 100.0% (4/4), ops.ts 100.0% (10/10), status.ts 85.7% (12/14), workspaces.ts 100.0% (16/16), Line.tsx 100.0% (7/7), Board.tsx 100.0% (16/16), ModePicker.tsx 100.0% (5/5), OwnTaskDialog.tsx 100.0% (25/25), StartDialog.tsx 100.0% (15/15), TaskRow.tsx 100.0% (5/5), Libretto.tsx 100.0% (6/6), Tour.tsx 100.0% (10/10); survivors justified in the allowlist
- [x] Consent in Automatic (W59, W205)
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-start.ts 100.0% (15/15), consent.ts 100.0% (19/19), start.ts 100.0% (10/10), libretto.ts 100.0% (4/4), line.ts 100.0% (10/10), tools.ts 100.0% (4/4), ops.ts 100.0% (10/10), status.ts 85.7% (12/14), workspaces.ts 100.0% (16/16), Line.tsx 100.0% (7/7), Board.tsx 100.0% (16/16), ModePicker.tsx 100.0% (5/5), OwnTaskDialog.tsx 100.0% (25/25), StartDialog.tsx 100.0% (15/15), TaskRow.tsx 100.0% (5/5), Libretto.tsx 100.0% (6/6), Tour.tsx 100.0% (10/10); survivors justified in the allowlist
- [x] Where no mode control is (W1733)
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-start.ts 100.0% (15/15), consent.ts 100.0% (19/19), start.ts 100.0% (10/10), libretto.ts 100.0% (4/4), line.ts 100.0% (10/10), tools.ts 100.0% (4/4), ops.ts 100.0% (10/10), status.ts 85.7% (12/14), workspaces.ts 100.0% (16/16), Line.tsx 100.0% (7/7), Board.tsx 100.0% (16/16), ModePicker.tsx 100.0% (5/5), OwnTaskDialog.tsx 100.0% (25/25), StartDialog.tsx 100.0% (15/15), TaskRow.tsx 100.0% (5/5), Libretto.tsx 100.0% (6/6), Tour.tsx 100.0% (10/10); survivors justified in the allowlist

## Review findings

1. blocker: MC14 and the decision «From outside no agent starts in auto mode» were false. MC14 amended with the three tools, the decision replaced and the two old sentences corrected.
2. should-fix: the card of MCP `start_task` did not say the agent goes on alone. Its title says it.
3. should-fix: the card of `line_up` did not either. Its title says it goes on alone when its turn comes.
4. should-fix: the phone sheet, a queued idea, the one-click Start and the tour did not say it. A grey line, a tooltip and the tour's sentences say it (W1733).
5. should-fix: the Automatic card overstated. New text everywhere the mode is explained.
6. blocker: a merge went through unasked, and Atril answered questions about merging or releasing by itself. The hook asks before a merge (W59) and those questions wait (W205).
- should-fix · rare · sticks (found while closing the last one): a release, `npm publish` or `gh release create`, was asked by nobody either. Fixed in the same rule.
