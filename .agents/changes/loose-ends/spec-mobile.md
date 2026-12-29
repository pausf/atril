# loose-ends, mobile

Targets: mobile

## Verification criteria

- **PH73** While the person reads further than 80 px from the end of a conversation, what arrives shall leave their place where it was; at the end, it shall scroll into view; and «Earlier messages» shall keep what was on screen where it was.
  Proof: src/renderer/phone/phone.test.tsx what is seen of a conversation is what it says
- **PH68** (amended) While a wait has one of W1684's `why`, the phone shall say W1684's words, with «Go on», or for `login` that it is signed in from Atril, on the Mac; and in a conversation that ends with that event (PH67) only the event's card shall say it. While W1780 holds, it shall have no «Go on», and say instead W1677's words with when it refills.
  Proof: src/renderer/phone/phone.test.tsx what happened in a conversation is said on the phone
  Proof: src/renderer/phone/phone.test.tsx a work stopped by the limit is not told to go on
  Proof: src/main/phone/ops.test.ts a work stopped by the limit says until when
