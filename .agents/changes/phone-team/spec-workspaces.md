# A step of a subagent names its file

Targets: workspaces

## Outcomes

The name of the file a subagent reads or edits is seen, however deep the folder of its work is.

## Scope boundaries

- Out: the steps of the conversation itself, that the window already takes the folder from.

## Constraints

- 80 characters, as W69.

## Prior decisions

- The folder is taken out where the transcript is read, not in each window: the phone and the MCP get it as well (assumed).

## Task breakdown

- The folder of the work goes to who reads the transcript.

## Verification criteria

- **W1522** (amended) When the window asks for a work's team, main shall answer one entry per listed subagent, in the list's order, each with `id`; `ask`, the first user text of its transcript cut at 2000 characters; `steps`, its last 200 tool uses as name, argument (W69's, with a file of the work named from its folder, and cut after that) and whether it failed; `said`, its last text; `tokens`, the sum of its messages' usage counting each message id once; and `model`, the last one named; a subagent with no stored path or no readable transcript shall come with an empty `ask`, `steps` and `said`, 0 `tokens` and a null `model`. One test holds a case per field.
  Proof: src/main/team.test.ts a subagent tells what it was asked, did, said and used
  Proof: src/main/team.test.ts a step names its file from the folder of the work, however long that is
