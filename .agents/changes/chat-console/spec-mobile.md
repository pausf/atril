# chat-console, on the phone

Targets: mobile

## Outcomes

- What the agent runs, and how it ended, is read and copied from the phone in the same console as on the Mac.

## Scope boundaries

- In: the commands of a work's conversation. Out: what the other tools were used on; the commands of subagents and bots.

## Constraints

- The phone never learns where the work is, nor the person's home.
- Each look brings the page again: of an answer goes only its end.
- Nothing wider than 390 px; a press takes 44 px.

## Prior decisions

- It is served over plain http, where the browser gives no clipboard.

## Task breakdown

- `page` with its commands, and the console in the conversation.

## Verification criteria

- **PH61** When the page of a conversation goes to a phone, each command of a `did` and its answer shall go, as an exception to PH5, with the work's folder left out and the home as `~` in both, the answer with its last 8 lines and 1000 characters and only for the latest three and those that failed, `lost` for the rest; the arguments of the other steps shall go empty as until now. The phone shall leave the commands out of the line of a stretch, with no line when there is nothing else, and show them in the same console, with presses of at least 44 px and a «Copy» that copies what is shown through a hidden field of the page, since the clipboard of the browser asks for a secure address.
  Proof: src/main/phone/ops.test.ts the commands go to the phone without where the work is
  Proof: src/renderer/phone/phone.test.tsx a command is read and copied from the phone
