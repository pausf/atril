# chat-events, on the phone

Targets: mobile

## Outcomes

- Why the agent stopped, and what happened in the conversation, is read from the phone in the same words as on the Mac.

## Scope boundaries

- In: the events of a work's conversation. Out: signing in to Claude from the phone, that opens a program on the Mac; notices for these events.

## Constraints

- The phone never learns where the work is, nor the person's home.
- Nothing wider than 360 px; a press takes 44 px.

## Prior decisions

- As on the Mac, «Tell it to go on» writes in the box and sends nothing.

## Task breakdown

- The events in `page`, and drawn in the conversation.

## Verification criteria

- **PH67** When the page of a conversation goes to a phone, each event (W1674) shall go with the work's folder left out of its words and its command, and the home as `~`. The phone shall draw events and compactions as W1676 and W1678 say, with presses of at least 44 px; and while one of W1677 is the last thing said or done and nothing is being sent, as a card with what happened, what it means and Claude's words folded: for `login`, that it is signed in from Atril, on the Mac; for the others, unless the plan has yet to refill, and while the box is there and empty and the agent asks nothing, «Tell it to go on», that writes in the box and sends nothing.
  Proof: src/main/phone/ops.test.ts what happened goes to the phone without where the work is
  Proof: src/renderer/phone/phone.test.tsx what happened in a conversation is said on the phone
