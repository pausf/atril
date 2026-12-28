# api-stop, on the phone

Targets: mobile

## Outcomes

- A turn that Claude failed is read on the phone as what it is, once, with what can be done from there.

## Scope boundaries

- In: the wait of W1684 in the home and in a conversation. Out: signing in to Claude from the phone.

## Constraints

- What opens a program on the Mac is not asked for from the phone.

## Prior decisions

- The conversation says it, as on the Mac (W1687).

## Task breakdown

- The wait's words, and only one of the two cards.

## Verification criteria

- **PH68** While a wait has one of W1684's `why`, the phone shall say W1684's words, with «Go on», or for `login` that it is signed in from Atril, on the Mac; and in a conversation that ends with that event (PH67) only the event's card shall say it.
  Proof: src/renderer/phone/phone.test.tsx what happened in a conversation is said on the phone
