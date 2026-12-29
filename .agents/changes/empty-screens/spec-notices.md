# empty-screens, notices

Targets: notices

## Verification criteria

- **W729** (amended) While no notice is stored, Notices shall show W1821's block, «What needs you, in one place», which says that it will tell of agents that need the person, MR reviews and comments, CI failures, finished QA runs and the watched pods that go down, with an example of three notices and no button, and neither «Mark all as read» nor the kind filters; with at least one notice both shall show as V5 says. Ceiling: one test holds a case per clause.
  Proof: src/renderer/notices/notices.test.ts an empty feed says what will arrive and hides its controls
