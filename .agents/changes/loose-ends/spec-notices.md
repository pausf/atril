# loose-ends, notices

Targets: notices

## Verification criteria

- **V6** (amended) Opening a notice shall mark it read and: for `review`, `comment`, `ci`, `cipass`, `following` and `opened`, open its MR page (M43) when the MR is in the latest listing (held app-wide, M9), say «Esta MR ya no está en la lista» when a listing that no forge failed in does not have it, and otherwise go to the MR screen, that opens the page once it is listed (M108); for `merged`, `closed` and `gone`, open the MR in its forge; for `ask`, `done`, `idle`, `stopped`, `qa`, `radar` and the stored legacy `agent`, open its workspace (for `qa`, its QA screen; for `radar`, the first of the two), or say «Ese trabajo ya no está» when it is gone; for `quota`, open nothing beyond marking it read.
  Proof: src/renderer/notices/notices.test.ts a notice opens what it is about
  Proof: src/renderer/notices/notices.test.ts merged, closed and gone open the forge
  Proof: src/renderer/notices/notices.test.ts a notice clicked before the lists waits for them
