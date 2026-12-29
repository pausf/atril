# small-things · mobile

Targets: mobile

## Verification criteria

- **PH68** (amended) While a wait has one of W1684's `why`, the phone shall say W1684's words, with «Go on», or for `login` that it is signed in from Atril, on the Mac; and in a conversation that ends with that event (PH67) only the event's card shall say it. While `why` is `limit` and the plan has yet to refill, at the time its conversation's last `limit` event says, it shall have no «Go on», and say instead W1677's words with when it refills.
  Proof: src/renderer/phone/phone.test.tsx what happened in a conversation is said on the phone
  Proof: src/renderer/phone/phone.test.tsx a work stopped by the limit is not told to go on
  Proof: src/main/phone/ops.test.ts a work stopped by the limit says until when
- **PH70** While the person is at the end of a bot's conversation, what arrives shall take them to the end; further up, it shall leave them where they are; what they send, or answer in its card, shall take them to the end, also when the look comes before the answer of the call; refused, it shall leave them where they were.
  Proof: src/renderer/phone/bot.test.tsx who reads older turns of a bot is left there
  Proof: src/renderer/phone/bot.test.tsx what is given takes to the end though the look comes before the answer
- **PH71** A step that failed, among those of a subagent (PH55), shall say so in words and in the colour of what is wrong.
  Proof: src/renderer/phone/team.test.tsx a failed step says so
- **PH72** When compacting is refused while the person has another conversation on screen, the refusal shall be there (PH60) when they come back to that one. It shall go once the reading is empty or lower than when it was pressed, or the work's state is `working`.
  Proof: src/renderer/phone/phone.test.tsx a compact refusal waits for who went elsewhere
  Proof: src/renderer/phone/phone.test.tsx a refused compaction goes once it was compacted or the agent works
