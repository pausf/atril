# permission-facts, mobile

Targets: mobile

## Outcomes

- A permission says on the phone what it does, and can be given for the whole work.

## Scope boundaries

- In: the card of a permission. Out: those of a bot.

## Constraints

- Who asks from outside never decides what is safe: main judges again.

## Prior decisions

- One file of rules for all.

## Task breakdown

- The card with its facts and its three buttons.

## Verification criteria

- **PH62** When a phone looks at a work that asks for a permission, it shall get the verdict and facts of W1714 with it and show them as W201's card does, «Allow» wide and first and the other two under it, or, when `careful`, «Deny» and «Allow this time» side by side and neither in colour; «Always allow» shall go by the same `answer`, that main judges again.
  Proof: src/renderer/phone/phone.test.tsx a permission says on the phone what it does
  Proof: src/main/phone/ops.test.ts always goes through the same door
