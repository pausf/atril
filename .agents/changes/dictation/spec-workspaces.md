# dictation, workspaces

Targets: workspaces

## Outcomes

- The message box says all it holds, the microphone among it.

## Scope boundaries

- In: W1485's list. Out: anything else of the box.

## Constraints

- Nothing.

## Prior decisions

- What the microphone does is `dictation`'s.

## Task breakdown

- The microphone inside the box.

## Verification criteria

- **W1485** (amended) The message box shall hold, inside one border, the text field, what goes with the message, «Add files», «Dictate» (DC5) and a round button named «Send», disabled while there is neither text but spaces nor files, while it is being sent, while a picture is being saved and while the work is stopped (W204). Under that border, one line shall hold the saved requests, «Turn into a task» in a conversation with the project, the model and the effort, and W1475's icon at its right end. One test holds every clause.
  Proof: src/renderer/look.test.ts the message box holds its tools and a round send button
