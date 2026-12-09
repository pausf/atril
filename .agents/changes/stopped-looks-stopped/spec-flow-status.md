# stopped-looks-stopped — flow-status

Targets: flow-status

## Outcomes

The right panel shows the subagents of a stopped work as cut off: «✕» and «cortado», no clock running, and their modal stops asking for the log.

## Scope boundaries

**In:** `src/renderer/flow/{FlowPanel,Subagents,Branches,SubagentModal}.tsx`, `src/renderer/flow/subagents.test.ts`.
**Out:** a duration for a cut subagent; anything in main.

## Constraints

- «Stopped» is the workspaces capability's test (W700): `stateOf` answers `stopped`, passed in as a prop.

## Prior decisions

- (2026-12-09, stopped-looks-stopped) A cut subagent shows «cortado» with no duration (assumed).

## Verification criteria

- **F27** (amended) While the selected workspace has subagent entries, the panel shall show them as branches under
  the current box of the timeline (F38) — or under the «Cambio» line when there is no current box, or under a «Subagentes» line at the top of the panel when there is no change — newest
  `startedAt` first, each a button labelled with its description (or its type), its type when a description is
  shown, a live dot while it runs or «✓» when it ended, and «{d}» (F27's durations, refreshed every second while
  any runs), its accessible name ending in «trabajando · {d}» or «terminado · {d}»; while the workspace is stopped (W700), an entry with no `endedAt` shall show «✕» instead of the dot and «cortado» instead of «{d}», its accessible name ending in «cortado», and no clock shall refresh; no «Subagentes» section shall show. One test holds a case per clause.
  Proof: src/renderer/flow/subagents.test.ts subagents hang from the current box
  Proof: src/renderer/flow/subagents.test.ts a stopped work's subagents read cut off
- **F28** (amended) When a subagent branch (F27) is pressed, the panel shall open a modal titled with its
  description (or its type), showing its type and «trabajando · {d}», «terminado · {d}» or (while the workspace is stopped and it has no `endedAt`) «cortado», and its log
  as monospace text: `> ` before the prompt, `⏺ ` before text and tool lines, `⎿ ` before the first
  result line, «✻ Pensando…» for thinking, and «Sin registro de este subagente» when the log is empty; continuation
  lines of a line carry no prefix; the panel shall ask for the log once when the modal opens and, while the subagent has no `endedAt` and the workspace is not stopped, again every
  second, and once more when `endedAt` arrives, then stop; when the entry leaves the list the modal shall
  close; Escape or «Cerrar» shall close it and return focus to the branch. The proof drives the polling with
  fake timers.
  Proof: src/renderer/flow/subagents.test.ts a subagent opens as a terminal
  Proof: src/renderer/flow/subagents.test.ts a stopped work's subagents read cut off
