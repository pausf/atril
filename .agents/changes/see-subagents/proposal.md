# The subagents in the conversation

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> Diseño cómo se van viendo los subagentes.

> De momento, desarrolla todo lo que tenemos, hazlo en la aplicación, que sea todo funcional

The reading: the agent hands work out and today that is one folded line, «2 subagentes». The person wants to see who is
working for them, on what, and what each came back with, where the conversation is.

## Decision log

### Session 2026-12-24
- Q: where does the card go? → A: in the conversation, after the last message said before the first of them started (assumed: the end of the conversation would push it away from what it belongs to)
- Q: which subagents? → A: the ones Atril already lists: those running and those finished since the person last wrote (W64). Older turns keep the line of steps they have (assumed)
- Q: what opens on press? → A: a tab of the right panel, «Subagentes», as in the sketch; the modal of F28 goes away and the branches of the Libretto tab open the same tab (assumed: one place to read a subagent, not two)
- Q: a percentage? → A: none, nobody knows how much is left; a moving line says it is alive (assumed)
- Q: stopping one, or all? → A: not here. Claude Code only does it from its own keyboard screen, and pressing those keys blind can hit something else; «Pausar» already stops the turn (assumed: a button comes the day it is tried on a real Claude Code)

## Outcomes

- While the agent has subagents, the conversation shows one card: how many work at once, and a row for each with its name,
  what it was asked, what it does now, how long and how many tokens. When one ends, its row says its answer.
- Pressing a row opens the right panel on it: what it was asked, its steps, its answer, its model, time and tokens.

## Scope boundaries

In: reading each subagent's transcript in main; the card; the tab; removing the modal.

Out (named): stopping subagents; subagents of subagents shown as a tree; subagents of earlier turns; the pictures a
subagent took; the tokens of a subagent in money (the spending card counts them already); marking which message each came from.

## Constraints

- A transcript is read only from the path the hook stored (W68); the window asks by work and subagent id. Its format is
  internal: each field is checked by type.
- What a subagent wrote is text from a model: it is drawn with the conversation's own `Markdown`, never as HTML.
- Colours are tokens; movement stops with «reduce motion»; `src/main/index.ts` does not grow past its line budget.

## Prior decisions

- The entries, their order and their end come from the hooks (W62–W64), as F27 and W66 read them.
- F41's peek and `subagents.log` stay as they are.
- `Chat` places the test run by time (W1513); the card follows the same rule.
- One reader of a subagent (this change): the tab. A second view would drift from it.
- ponytail: every reading reads the whole transcript of each subagent listed (at most 20) while the card or the tab is on
  screen and any runs, every 2 s; reading only what was added is the way out once one weighs several MB. The same ceiling is
  already named in `subagents.log`.

## Task breakdown

1. Main tells what each subagent was asked, did, answered and used.
2. The card in the conversation.
3. The tab, in place of the modal.

## Verification criteria

- **W1522** When the window asks for a work's team, main shall answer one entry per listed subagent, in the list's order, each with `id`; `ask`, the first user text of its transcript cut at 2000 characters; `steps`, its last 200 tool uses as name, argument (W69's) and whether it failed; `said`, its last text; `tokens`, the sum of its messages' usage counting each message id once; and `model`, the last one named; a subagent with no stored path or no readable transcript shall come with an empty `ask`, `steps` and `said`, 0 `tokens` and a null `model`. One test holds a case per field.
  Proof: src/main/team.test.ts a subagent tells what it was asked, did, said and used
- **W1523** While the selected work has listed subagents and its conversation is shown, the conversation shall show one card after the last message whose time is not later than the second the first of them started, by W1513's rule (before all of them when there is none, and not at all while that message is in an earlier page not yet asked for); its title shall be «{n} subagentes a la vez» («1 subagente trabajando») while any runs, «Los subagentes han terminado» («El subagente ha terminado») when none does, and «Subagentes cortados» while the work is stopped and any had not ended, with the total of tokens beside it when it is above 0. One test holds a case per title and place.
  Proof: src/renderer/chat/team.test.ts the card sits where they started and says how many work
- **W1524** Each row of the card shall show its description (or its type), its type when the description is shown, its time as F27 writes it («cortado» instead when it was cut), its tokens when above 0, and one line: while it runs, its last step's name and argument, or «Pensando…» before the first; once it ended, the first non-empty line of what it said without the marks of a heading, a list, a quote, bold or code, or «Ha terminado» when it said nothing; and «cortado» when the work is stopped and it had not ended. One test holds a case per line.
  Proof: src/renderer/chat/team.test.ts each row says what it does now, and then what it answered
- **W1525** While the card or the subagents' tab can be seen (the work's screen in front and, for the tab, the panel neither folded nor a closed drawer), the window shall ask for the team when it appears and each time a subagent starts, ends or leaves the list, so once more after the last one ends, and every 2 s while any runs and the work is not stopped, and an answer for another work shall be ignored; one that cannot be seen shall not ask. One test counts the calls in each case.
  Proof: src/renderer/chat/team.test.ts the team is asked only while somebody looks
- **W1526** While the selected work has listed subagents, the right panel shall have a fourth tab, «Subagentes», with a button per subagent (the pressed one marked) and, for the chosen one, «Le ha pedido» with its `ask`, «Lo que hace» or, once ended or cut, «Lo que ha hecho» with its steps, failed ones said as such, «Le ha contestado» with what it said once it ended, and its model, time and tokens, each part left out when empty, and «Aún no ha hecho nada» or, once ended or cut, «Sin registro de este subagente» when its ask, steps and answer all are; with none chosen, the one that was the newest running, or the newest, when the tab opened, kept while it is listed. When the list becomes empty the tab shall go and, if it was the one in sight, the panel shall show «Libretto». One test holds a case per part.
  Proof: src/renderer/chat/team.test.ts the tab tells one subagent whole
- **W1527** When a row of the card or a branch (F27) is pressed, the right panel shall open (also when it was hidden) on the subagents' tab with that subagent chosen and the focus on its button. One test presses both, one of them with the panel hidden.
  Proof: src/renderer/chat/team.test.ts a row and a branch open the same place

And in `spec-flow-status.md`: F28 (amended).

## Approach

### Summary

`src/main/team.ts` reads each listed transcript once and gives the five fields; the window keeps them in one hook, `useTeam`,
used by the card in `Chat` and by the new tab in `FlowPanel`. The modal is deleted.

### Technical context

`src/main/{team,subagents,index}.ts`, `src/preload/{api,index,i18n-es}.ts`, `src/renderer/chat/{Chat,Team}.tsx`,
`src/renderer/flow/{FlowPanel,Subagents,Branches,TeamTab}.tsx`, `App.tsx`, `Workspace.tsx`, `styles.css`, `mockApi.ts`.
`SubagentModal.tsx` goes away with its styles and texts.

### The approach

- `team.ts`: `teamOf(text)`, one pass over the lines by type (`toolArg` for arguments, a `tool_result` with `is_error` marks its
  step, usage by message id, the last value winning as in `cost.ts`); `createSubagents` gains `team(id)` beside `log`. The
  handler registers beside the other subagent handlers.
- `useTeam(id, entries, on, stopped)`: reads, polls and drops late answers. Both views call it; two on screen ask twice, which is
  accepted (small files, local).
- The card is one more row spliced into `Chat`'s flat list, by the rule of the test run; when both fall in the same place the
  subagents go first.
- The tour's step on the branches says what pressing one does now.
- `App` holds `subAsk: { n, id }`, as `codeAsk` does for the code tab; `FlowPanel` follows it. `App` shows the panel when hidden,
  as it already does for the code.
- Each subagent has a fixed colour by its place in the list, from tokens the test run and the marks already use; identity never
  rests on it alone, the name is always there.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Keep the modal and enrich it | It covers the conversation the person is following |
| Take the answer from SubagentStop's `last_assistant_message` | The hook promises never to keep the prompt or the last message; the transcript already has it |
| Push the team from main as it changes | A watcher per transcript for something seen a few seconds; polling while looked at is enough |

### Risks

| Risk | What catches it |
|---|---|
| Polling 20 long transcripts | Only while on screen and running (W1525); the ceiling is named |
| The card jumps as pages load | W1523's rule and the run's own test of place |
| A tab that vanishes under the person | W1526's last clause |

### Validation and rollback

New tests seen red first; `chat.test.ts`, `qa-list.test.ts`, `subagents.test.ts` and `tutorial.test.ts` stay green; mutation of
`team.ts`, `Team.tsx`, `TeamTab.tsx`; driven in the real app at 1440, 1240 and 900 px in both themes with seeded transcripts. One
revert undoes it.

### Complexity deliberately kept

None.

## Checklist

- [x] main tells what each subagent was asked, did, said and used · Closes: W1522
  Evidence: team.test.ts (main) green · Mutation: team.ts 98.7% (76/77, floor 80), subagents.ts 92.9% (13/14), cost.ts 100% (9/9), survivors in the allowlist; wiring in main and the preload, no unit test
- [x] the card in the conversation · waits on box 1 · Closes: W1523, W1524, W1525
  Evidence: team.test.ts (chat) green; driven in the real app and recorded · Mutation: Team.tsx 99.2% (262/264), Chat.tsx 97.6% (41/42, the last one covered by a case written after the run), App.tsx 89.7% (26/29), survivors in the allowlist
- [x] the tab in place of the modal, opened from the card and the branches · waits on box 2 · Closes: W1526, W1527, F28
  Evidence: team.test.ts (chat) and flow/subagents.test.ts green; in the recording · Mutation: FlowPanel.tsx 100% (55/55), Subagents.tsx 100% (7/7), Branches.tsx, Boxes.tsx, Workspace.tsx and Tour.tsx no survivor

## Review findings

- fixed: coming back to the tab took the focus and undid the choice; the panel keeps both and the focus is asked once.
- fixed: the card went on asking in «Todos» and behind the large code.
- fixed: running, finished and cut were told only by a colour and an icon; a screen reader hears them now.
- fixed: the proof of a late answer passed without its guard; it now answers out of order.
- fixed: numbered lists and «+» kept their mark in a row's one line.
- fixed: the focus was lost when the tab went away; it goes to the «Libretto» tab.
- fixed: the mutation run found that with two running and two ended, a count could not tell one kind from the other; each row is
  looked at now. Also without a test until then: a run beside the card, the enlarged code of a box, and a work without Libretto.
