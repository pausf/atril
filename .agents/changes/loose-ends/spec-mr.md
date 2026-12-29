# loose-ends, mr

Targets: mr

## Verification criteria

- **M108** While the MR screen is asked to open an MR, it shall say that the lists are loading until they come and then open it; when they come from every forge without it, «This MR is no longer in the list»; when a forge failed, that forge's problem and nothing about the MR being gone; and when the lists cannot be read at all, that they could not, with «Check again».
  Proof: src/renderer/notices/notices.test.ts a notice clicked before the lists waits for them
